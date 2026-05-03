import type { DeviceEQProfile, EQBand, HeadsetProfile } from "./types.js";

const TEN_BAND_FREQUENCIES_HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

function buildBands(gains: number[]): EQBand[] {
  return TEN_BAND_FREQUENCIES_HZ.map((frequencyHz, index) => ({
    index,
    frequencyHz,
    q: 1.0,
    gainDb: gains[index] ?? 0,
    enabled: true
  }));
}

const DEFAULT_PROFILE_GAINS: Record<HeadsetProfile, number[]> = {
  iem: [2.5, 2.0, 1.5, 0.8, 0.2, 0.0, -1.0, -1.8, -0.8, 0.4],
  over_ear: [0.8, 0.8, 0.4, 0.0, -0.2, 0.0, 0.2, 0.2, 0.6, 0.8],
  tws_airpods: [1.5, 1.2, 0.8, 0.4, 0.0, -0.2, -0.8, -1.0, -0.3, 0.5],
  speakers: [-1.2, -0.8, -0.4, 0.0, 0.3, 0.6, 0.6, 0.2, -0.2, -0.6],
  unknown: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
};

export function createDefaultProfile(
  deviceId: string,
  deviceName: string,
  headsetProfile: HeadsetProfile
): DeviceEQProfile {
  const now = Date.now();
  return {
    deviceId,
    deviceName,
    headsetProfile,
    eqBands: buildBands(DEFAULT_PROFILE_GAINS[headsetProfile]),
    gainDb: 0,
    userOverriddenBands: [],
    updatedAtEpochMs: now
  };
}
