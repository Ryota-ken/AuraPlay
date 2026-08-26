// Regression test for issue #1: detectHeadsetProfile crashes when deviceName is missing
import { describe, it, expect } from "vitest";
import { detectHeadsetProfile } from "./headsetDetection.js";

describe("detectHeadsetProfile issue #1 regression", () => {
  it("returns unknown for null descriptor", () => {
    expect(detectHeadsetProfile(null)).toBe("unknown");
  });

  it("returns unknown for undefined descriptor", () => {
    expect(detectHeadsetProfile(undefined as never)).toBe("unknown");
  });

  it("BUG CHECK: does not crash when deviceName is undefined", () => {
    expect(() => detectHeadsetProfile({
      deviceId: "15", deviceName: undefined as never, connectionType: "usb",
    })).not.toThrow();
  });

  it("BUG CHECK: does not crash when descriptor is empty object", () => {
    expect(() => detectHeadsetProfile({} as never)).not.toThrow();
  });

  it("still detects airpods by name (fix preserves behavior)", () => {
    expect(detectHeadsetProfile({
      deviceId: "1", deviceName: "AirPods Pro", connectionType: "bluetooth",
    })).toBe("tws_airpods");
  });
});
