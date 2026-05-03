declare module "react-native-palette" {
  export interface PaletteResult {
    vibrant?: string;
    darkVibrant?: string;
    lightVibrant?: string;
    muted?: string;
    darkMuted?: string;
    lightMuted?: string;
  }

  export function getColors(uri: string, options?: { fallback?: string }): Promise<PaletteResult>;
}
