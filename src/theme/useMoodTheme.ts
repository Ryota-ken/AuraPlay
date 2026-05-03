import { useEffect, useMemo, useState } from "react";
import { buildMoodTheme } from "./moodTheme.js";
import { getPlatformExtractor } from "./colorExtraction.js";
import type { MoodTheme } from "./types.js";

const FALLBACK = {
  primary: "#5f6df5",
  secondary: "#7b88ff",
  accent: "#d6dcff",
  mood: "chill"
} as const;

export function useMoodTheme(
  albumArtUri: string | null | undefined,
  options?: { platform?: "mobile" | "desktop"; darkModeOverride?: boolean }
): MoodTheme {
  const platform = options?.platform ?? "mobile";
  const darkModeOverride = options?.darkModeOverride ?? false;
  const [state, setState] = useState<MoodTheme>(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    if (!albumArtUri) {
      setState(FALLBACK);
      return;
    }

    const run = async (): Promise<void> => {
      try {
        const extractor = getPlatformExtractor(platform);
        const colors = await extractor.extract(albumArtUri);
        const [primary, secondary, accent] = [
          colors[0] ?? FALLBACK.primary,
          colors[1] ?? FALLBACK.secondary,
          colors[2] ?? FALLBACK.accent
        ];
        const moodTheme = buildMoodTheme(primary, secondary, accent, darkModeOverride);
        if (!cancelled) {
          setState(moodTheme);
        }
      } catch {
        if (!cancelled) {
          const moodTheme = buildMoodTheme(
            FALLBACK.primary,
            FALLBACK.secondary,
            FALLBACK.accent,
            darkModeOverride
          );
          setState(moodTheme);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [albumArtUri, platform, darkModeOverride]);

  return useMemo(() => state, [state]);
}
