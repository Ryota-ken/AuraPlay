import { contrastRatio, hexToRgb, lighten, mix, rgbToHsl, saturate } from "./colorMath.js";
import type { MoodMode, MoodTheme, ThemeDerivatives } from "./types.js";

export function mapMoodFromColor(primaryHex: string): MoodMode {
  const hsl = rgbToHsl(hexToRgb(primaryHex));
  if (hsl.l < 0.18 || hsl.s < 0.08) return "late_night";
  if ((hsl.h >= 0 && hsl.h <= 55) || (hsl.h >= 330 && hsl.h <= 359)) return "energetic";
  if (hsl.h >= 180 && hsl.h <= 330) return "chill";
  if (hsl.h >= 80 && hsl.h <= 179) return "focus";
  return "chill";
}

export function buildMoodTheme(primary: string, secondary: string, accent: string, darkOverride: boolean): MoodTheme {
  const mood = mapMoodFromColor(primary);
  if (darkOverride) {
    return {
      primary: mix(primary, "#0e1018", 0.65),
      secondary: mix(secondary, "#161927", 0.6),
      accent: mix(accent, "#8797ff", 0.25),
      mood: "late_night"
    };
  }

  switch (mood) {
    case "energetic":
      return {
        primary: saturate(lighten(primary, 0.04), 0.12),
        secondary: saturate(lighten(secondary, 0.02), 0.08),
        accent: saturate(accent, 0.1),
        mood
      };
    case "chill":
      return {
        primary: saturate(lighten(primary, 0.03), -0.15),
        secondary: saturate(lighten(secondary, 0.04), -0.2),
        accent: saturate(accent, -0.1),
        mood
      };
    case "focus":
      return {
        primary: mix(primary, "#8ba09b", 0.28),
        secondary: mix(secondary, "#c4cbc8", 0.24),
        accent: mix(accent, "#6f8f86", 0.22),
        mood
      };
    case "late_night":
      return {
        primary: mix(primary, "#121420", 0.55),
        secondary: mix(secondary, "#1b2030", 0.5),
        accent: mix(accent, "#7788df", 0.35),
        mood
      };
  }
}

export function buildThemeDerivatives(theme: MoodTheme): ThemeDerivatives {
  const backgroundTop = mix(theme.primary, "#111318", theme.mood === "late_night" ? 0.68 : 0.38);
  const backgroundBottom = mix(theme.secondary, "#1e2230", theme.mood === "late_night" ? 0.72 : 0.42);
  const controlSurface = mix(theme.primary, "#ffffff", theme.mood === "chill" ? 0.28 : 0.18);

  const candidateLight = "#f2f4ff";
  const candidateDark = "#1f2634";
  const textPrimary = contrastRatio(controlSurface, candidateLight) >= 4.5 ? candidateLight : candidateDark;
  const textSecondary = contrastRatio(controlSurface, lighten(textPrimary, 0.15)) >= 4.5
    ? lighten(textPrimary, 0.15)
    : mix(textPrimary, controlSurface, 0.35);

  return {
    backgroundTop,
    backgroundBottom,
    controlSurface,
    textPrimary,
    textSecondary
  };
}
