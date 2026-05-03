import type { HSLColor, RGBColor } from "./types.js";

export function hexToRgb(hex: string): RGBColor {
  const raw = hex.replace("#", "");
  const normalized = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
  const num = Number.parseInt(normalized, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

export function rgbToHex(color: RGBColor): string {
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

export function rgbToHsl(rgb: RGBColor): HSLColor {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
  }
  h = Math.round(h * 60);
  if (h < 0) h += 360;

  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}

export function hslToRgb(hsl: HSLColor): RGBColor {
  const c = (1 - Math.abs(2 * hsl.l - 1)) * hsl.s;
  const hh = hsl.h / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;

  if (hh >= 0 && hh < 1) [r, g, b] = [c, x, 0];
  else if (hh < 2) [r, g, b] = [x, c, 0];
  else if (hh < 3) [r, g, b] = [0, c, x];
  else if (hh < 4) [r, g, b] = [0, x, c];
  else if (hh < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const m = hsl.l - c / 2;
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255)
  };
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const [rs, gs, bs] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

export function mix(hexA: string, hexB: string, amount: number): string {
  const a = clamp01(amount);
  const c1 = hexToRgb(hexA);
  const c2 = hexToRgb(hexB);
  return rgbToHex({
    r: Math.round(c1.r + (c2.r - c1.r) * a),
    g: Math.round(c1.g + (c2.g - c1.g) * a),
    b: Math.round(c1.b + (c2.b - c1.b) * a)
  });
}

export function saturate(hex: string, delta: number): string {
  const hsl = rgbToHsl(hexToRgb(hex));
  hsl.s = clamp01(hsl.s + delta);
  return rgbToHex(hslToRgb(hsl));
}

export function lighten(hex: string, delta: number): string {
  const hsl = rgbToHsl(hexToRgb(hex));
  hsl.l = clamp01(hsl.l + delta);
  return rgbToHex(hslToRgb(hsl));
}

function toHex(value: number): string {
  return value.toString(16).padStart(2, "0");
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}
