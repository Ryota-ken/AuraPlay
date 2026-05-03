import type { PlaybackBackend } from "./audioEngine.js";

export interface TrackPlayerLike {
  setVolume(volume: number): Promise<void>;
  getVolume(): Promise<number>;
  updateOptions(options: Record<string, unknown>): Promise<void>;
}

export class TrackPlayerBackend implements PlaybackBackend {
  public constructor(private readonly trackPlayer: TrackPlayerLike) {}

  public async setVolume(volume: number): Promise<void> {
    await this.trackPlayer.setVolume(volume);
  }

  public async getVolume(): Promise<number> {
    return this.trackPlayer.getVolume();
  }

  public async enableGapless(enabled: boolean): Promise<void> {
    await this.trackPlayer.updateOptions({
      android: { alwaysPauseOnInterruption: !enabled },
      ios: { autoHandleInterruptions: true }
    });
  }

  public async setCrossfade(seconds: number): Promise<void> {
    await this.trackPlayer.updateOptions({
      // App-level queue mixer should read this value and schedule gain ramps.
      crossfadeSeconds: Math.max(0, Math.min(seconds, 12))
    });
  }

  public async setSpatialAudio(enabled: boolean): Promise<void> {
    await this.trackPlayer.updateOptions({
      // iOS/Android output session layer can map this to 3D/spatial route config.
      spatialAudioEnabled: enabled
    });
  }
}
