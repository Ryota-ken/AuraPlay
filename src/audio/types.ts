export type HeadsetProfile = "iem" | "over_ear" | "tws_airpods" | "speakers" | "unknown";

export interface EQBand {
  index: number;
  frequencyHz: number;
  q: number;
  gainDb: number;
  enabled: boolean;
}

export interface DeviceDescriptor {
  deviceId: string;
  deviceName: string;
  connectionType: "bluetooth" | "usb" | "built_in" | "unknown";
  bluetoothClass?: number;
  usbAudioClass?: number;
  supportsTransparencyMode?: boolean;
  channelCount?: number;
}

export interface DeviceEQProfile {
  deviceId: string;
  deviceName: string;
  headsetProfile: HeadsetProfile;
  eqBands: EQBand[];
  gainDb: number;
  userOverriddenBands: number[];
  updatedAtEpochMs: number;
}

export interface ReplayGainResult {
  trackPath: string;
  integratedLufs: number;
  peak: number;
  targetLufs: number;
  recommendedGainDb: number;
}

export interface AudioEngineOptions {
  targetLufs?: number;
  crossfadeSeconds?: number;
  enableSpatialByDefault?: boolean;
}
