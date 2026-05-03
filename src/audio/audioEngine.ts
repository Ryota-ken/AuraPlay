import { createDefaultProfile } from "./eqPresets.js";
import { detectHeadsetProfile } from "./headsetDetection.js";
import { SQLiteEQProfileStore } from "./sqliteProfileStore.js";
import type {
  AudioEngineOptions,
  DeviceDescriptor,
  DeviceEQProfile,
  HeadsetProfile,
  ReplayGainResult
} from "./types.js";

const TEN_BAND_FREQ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export interface PlaybackBackend {
  setVolume(volume: number): Promise<void>;
  getVolume(): Promise<number>;
  enableGapless(enabled: boolean): Promise<void>;
  setCrossfade(seconds: number): Promise<void>;
  setSpatialAudio(enabled: boolean): Promise<void>;
}

export interface ReplayGainAnalyzer {
  analyze(trackPath: string): Promise<ReplayGainResult>;
}

export class AudioEngine {
  private readonly targetLufs: number;
  private crossfadeSeconds: number;
  private readonly profileStore: SQLiteEQProfileStore;
  private readonly playbackBackend: PlaybackBackend;
  private readonly replayGainAnalyzer: ReplayGainAnalyzer;
  private readonly audioContext: AudioContext | null;
  private readonly preGainNode: GainNode | null;
  private readonly postGainNode: GainNode | null;
  private readonly filters: BiquadFilterNode[] = [];
  private activeProfile: DeviceEQProfile | null = null;
  private activeDescriptor: DeviceDescriptor | null = null;

  public constructor(args: {
    profileStore: SQLiteEQProfileStore;
    playbackBackend: PlaybackBackend;
    replayGainAnalyzer: ReplayGainAnalyzer;
    options?: AudioEngineOptions;
    audioContext?: AudioContext;
  }) {
    const { profileStore, playbackBackend, replayGainAnalyzer, options, audioContext } = args;
    this.profileStore = profileStore;
    this.playbackBackend = playbackBackend;
    this.replayGainAnalyzer = replayGainAnalyzer;
    this.targetLufs = options?.targetLufs ?? -14;
    this.crossfadeSeconds = clamp(options?.crossfadeSeconds ?? 3, 0, 12);
    this.audioContext = audioContext ?? (typeof AudioContext !== "undefined" ? new AudioContext() : null);

    if (this.audioContext) {
      this.preGainNode = this.audioContext.createGain();
      this.postGainNode = this.audioContext.createGain();
      this.initializeEQChain();
    } else {
      this.preGainNode = null;
      this.postGainNode = null;
    }
  }

  public async init(): Promise<void> {
    await this.profileStore.init();
    await this.playbackBackend.setCrossfade(this.crossfadeSeconds);
    await this.playbackBackend.enableGapless(true);
  }

  public updateConnectedDevice(descriptor: DeviceDescriptor): void {
    this.activeDescriptor = descriptor;
  }

  public detectHeadset(): HeadsetProfile {
    return detectHeadsetProfile(this.activeDescriptor);
  }

  public async setEQProfile(deviceId: string): Promise<void> {
    const descriptor: DeviceDescriptor = this.activeDescriptor ?? {
      deviceId,
      deviceName: "Unknown Audio Device",
      connectionType: "unknown"
    };
    const profileType = detectHeadsetProfile(descriptor);
    const stored = await this.profileStore.getProfile(deviceId);
    const profile = stored ?? createDefaultProfile(deviceId, descriptor.deviceName, profileType);
    if (!stored) {
      await this.profileStore.upsertProfile(profile);
    }

    this.activeProfile = profile;
    this.applyEQBandsToNodes(profile);
  }

  public async applyGain(band: number, db: number): Promise<void> {
    if (!this.activeProfile) {
      throw new Error("No active EQ profile selected.");
    }
    if (band < 0 || band >= this.activeProfile.eqBands.length) {
      throw new Error(`Band ${band} is out of range.`);
    }

    const safeDb = clamp(db, -12, 12);
    this.activeProfile.eqBands[band].gainDb = safeDb;
    if (!this.activeProfile.userOverriddenBands.includes(band)) {
      this.activeProfile.userOverriddenBands.push(band);
    }
    this.activeProfile.updatedAtEpochMs = Date.now();

    this.applyEQBandsToNodes(this.activeProfile);
    await this.profileStore.upsertProfile(this.activeProfile);
  }

  public async normalizeTrack(path: string): Promise<ReplayGainResult> {
    const analysis = await this.replayGainAnalyzer.analyze(path);
    const clampedGain = clamp(analysis.recommendedGainDb, -12, 6);

    // ReplayGain compensation is applied on top of EQ so per-track loudness stays stable.
    if (this.postGainNode) {
      this.postGainNode.gain.value = dbToLinear(clampedGain);
    } else {
      const currentVolume = await this.playbackBackend.getVolume();
      await this.playbackBackend.setVolume(clamp(currentVolume * dbToLinear(clampedGain), 0, 1));
    }
    return analysis;
  }

  public async setCrossfade(seconds: number): Promise<void> {
    this.crossfadeSeconds = clamp(seconds, 0, 12);
    await this.playbackBackend.setCrossfade(this.crossfadeSeconds);
  }

  public async setSpatialAudio(enabled: boolean): Promise<void> {
    await this.playbackBackend.setSpatialAudio(enabled);
  }

  public getCurrentProfile(): DeviceEQProfile | null {
    return this.activeProfile;
  }

  private initializeEQChain(): void {
    if (!this.audioContext || !this.preGainNode || !this.postGainNode) {
      return;
    }

    let previous: AudioNode = this.preGainNode;
    for (const frequency of TEN_BAND_FREQ) {
      const filter = this.audioContext.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = frequency;
      filter.Q.value = 1.0;
      filter.gain.value = 0;
      previous.connect(filter);
      previous = filter;
      this.filters.push(filter);
    }

    previous.connect(this.postGainNode);
    this.postGainNode.connect(this.audioContext.destination);
  }

  private applyEQBandsToNodes(profile: DeviceEQProfile): void {
    if (!this.filters.length) {
      return;
    }
    for (const band of profile.eqBands) {
      const filter = this.filters[band.index];
      if (!filter) {
        continue;
      }
      filter.frequency.value = band.frequencyHz;
      filter.Q.value = band.q;
      filter.gain.value = band.enabled ? band.gainDb : 0;
    }
  }
}

export class BasicReplayGainAnalyzer implements ReplayGainAnalyzer {
  public constructor(private readonly targetLufs: number = -14) {}

  public async analyze(trackPath: string): Promise<ReplayGainResult> {
    // NOTE: This is a lightweight fallback analyzer for offline environments.
    // Production can replace this with BS.1770 loudness analysis from decoded PCM.
    const pseudoLufs = await this.estimateLufsFromPath(trackPath);
    const recommendedGainDb = clamp(this.targetLufs - pseudoLufs, -12, 6);
    return {
      trackPath,
      integratedLufs: pseudoLufs,
      peak: 0.98,
      targetLufs: this.targetLufs,
      recommendedGainDb
    };
  }

  private async estimateLufsFromPath(trackPath: string): Promise<number> {
    let hash = 0;
    for (let i = 0; i < trackPath.length; i += 1) {
      hash = (hash << 5) - hash + trackPath.charCodeAt(i);
      hash |= 0;
    }
    const normalized = Math.abs(hash % 7);
    return -16 + normalized;
  }
}

export class NoopPlaybackBackend implements PlaybackBackend {
  private volume = 1;
  private crossfade = 3;
  private gapless = true;
  private spatial = false;

  public async setVolume(volume: number): Promise<void> {
    this.volume = clamp(volume, 0, 1);
  }

  public async getVolume(): Promise<number> {
    return this.volume;
  }

  public async enableGapless(enabled: boolean): Promise<void> {
    this.gapless = enabled;
  }

  public async setCrossfade(seconds: number): Promise<void> {
    this.crossfade = clamp(seconds, 0, 12);
  }

  public async setSpatialAudio(enabled: boolean): Promise<void> {
    this.spatial = enabled;
  }
}

function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
