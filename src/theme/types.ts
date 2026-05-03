export type MoodMode = "energetic" | "chill" | "focus" | "late_night";

export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface HSLColor {
  h: number;
  s: number;
  l: number;
}

export interface MoodTheme {
  primary: string;
  secondary: string;
  accent: string;
  mood: MoodMode;
}

export interface ThemeDerivatives {
  backgroundTop: string;
  backgroundBottom: string;
  controlSurface: string;
  textPrimary: string;
  textSecondary: string;
}

export interface MoodThemeResult extends MoodTheme {
  loading: boolean;
  derivatives: ThemeDerivatives;
}

export interface DarkModeOverride {
  enabled: boolean;
}
