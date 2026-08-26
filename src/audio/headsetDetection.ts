import type { DeviceDescriptor, HeadsetProfile } from "./types.js";

export function detectHeadsetProfile(descriptor: DeviceDescriptor | null): HeadsetProfile {
  if (!descriptor) {
    return "unknown";
  }

  const name = (descriptor.deviceName ?? "").toLowerCase();

  if (name.includes("airpods") || name.includes("buds") || descriptor.supportsTransparencyMode) {
    return "tws_airpods";
  }

  if (name.includes("iem") || name.includes("in-ear") || name.includes("in ear")) {
    return "iem";
  }

  if (name.includes("headphone") || name.includes("over-ear") || name.includes("over ear")) {
    return "over_ear";
  }

  if (descriptor.channelCount && descriptor.channelCount >= 2 && descriptor.connectionType === "built_in") {
    return "speakers";
  }

  if (descriptor.usbAudioClass === 0x01) {
    if (name.includes("speaker") || name.includes("monitor")) {
      return "speakers";
    }
    return "over_ear";
  }

  if (descriptor.connectionType === "bluetooth") {
    // Bluetooth headset profile fallback:
    // For unknown BT output devices, prefer TWS tuning over flat response.
    return "tws_airpods";
  }

  return "unknown";
}
