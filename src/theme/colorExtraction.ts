import { kMeansDominantColors } from "./kMeans.js";
import type { RGBColor } from "./types.js";

export interface PaletteExtractor {
  extract(uri: string): Promise<string[]>;
}

export class MobilePaletteExtractor implements PaletteExtractor {
  public async extract(uri: string): Promise<string[]> {
    const palette = await import("react-native-palette");
    const result = await palette.getColors(uri, { fallback: "#6677ff" });
    const fallback = "#6677ff";
    const picks = [result.vibrant, result.darkVibrant, result.lightVibrant].filter(Boolean) as string[];
    return picks.length ? picks.slice(0, 3) : [fallback, "#8f9cff", "#cfd6ff"];
  }
}

export class DesktopSharpExtractor implements PaletteExtractor {
  public async extract(uri: string): Promise<string[]> {
    const sharp = (await import("sharp")).default;
    const image = sharp(uri).resize(96, 96, { fit: "cover" }).removeAlpha();
    const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
    const pixels: RGBColor[] = [];

    // Downsample by skipping pixels to keep extraction fast on desktop.
    for (let i = 0; i < data.length; i += info.channels * 4) {
      pixels.push({
        r: data[i],
        g: data[i + 1],
        b: data[i + 2]
      });
    }
    return kMeansDominantColors(pixels, 3);
  }
}

export function getPlatformExtractor(platform: "mobile" | "desktop"): PaletteExtractor {
  return platform === "mobile" ? new MobilePaletteExtractor() : new DesktopSharpExtractor();
}
