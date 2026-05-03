import { MAJOR_PROFILE, MINOR_PROFILE, rotateProfile } from "./krumhanslSchmuckler.js";
import type { Track, UserPreferences } from "./types.js";

export const FEATURE_DIM = 47;

/** Indices: 0-11 key template, 12 energy, 13 bpm/200, 14 dance, 15-46 genre hash */
export function trackToFeatureVector(track: Track): number[] {
  const v = new Array(FEATURE_DIM).fill(0);
  const chroma = keyStringToChroma(track.key);
  for (let i = 0; i < 12; i += 1) v[i] = chroma[i];
  v[12] = clamp01(track.energy ?? 0.15);
  v[13] = clamp01((track.bpm ?? 100) / 200);
  v[14] = clamp01(track.danceability ?? 0.5);
  addGenreHash(v, track.genre.trim().toLowerCase() || "unknown", 1);
  return normalizeL2(v);
}

/** Taste vector from stored preference JSON (genre/artist weights + ranges). */
export function preferencesToTasteVector(prefs: UserPreferences): number[] {
  const v = new Array(FEATURE_DIM).fill(0);
  for (let i = 0; i < 12; i += 1) v[i] = 1 / 12;

  const eMid = (prefs.energy_range.min + prefs.energy_range.max) / 2;
  const bMid = (prefs.bpm_range.min + prefs.bpm_range.max) / 2;
  v[12] = clamp01(eMid);
  v[13] = clamp01(bMid / 200);
  v[14] = 0.5;

  let gw = 0;
  for (const w of Object.values(prefs.genre_weights)) gw += Math.max(0, w);
  if (gw > 1e-6) {
    for (const [genre, w] of Object.entries(prefs.genre_weights)) {
      if (w > 0) addGenreHash(v, genre, w / gw);
    }
  } else {
    addGenreHash(v, "unknown", 1);
  }

  const sliceSum = v.slice(15, FEATURE_DIM).reduce((s, x) => s + x, 0);
  if (sliceSum > 0) {
    for (let i = 15; i < FEATURE_DIM; i += 1) v[i] /= sliceSum;
  }
  return normalizeL2(v);
}

function keyStringToChroma(key: string | null): number[] {
  if (!key) return new Array(12).fill(1 / 12);
  const parsed = parseKey(key);
  if (!parsed) return new Array(12).fill(1 / 12);
  const prof = parsed.minor ? MINOR_PROFILE : MAJOR_PROFILE;
  const rotated = rotateProfile(prof, parsed.tonic);
  const sum = rotated.reduce((s, x) => s + x, 0);
  if (sum < 1e-9) return new Array(12).fill(1 / 12);
  return rotated.map((x) => x / sum);
}

function parseKey(key: string): { tonic: number; minor: boolean } | null {
  const parts = key.trim().split(/\s+/);
  if (parts.length < 2) return null;
  const root = parts[0]?.replace("♯", "#").replace("♭", "b") ?? "";
  const mode = parts[1]?.toLowerCase() ?? "";
  const tonic = NOTE_TO_PC[root];
  if (tonic === undefined) return null;
  return { tonic, minor: mode.startsWith("min") };
}

const NOTE_TO_PC: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11
};

function addGenreHash(v: number[], genre: string, weight: number): void {
  const h0 = simpleHash(genre);
  for (let b = 0; b < 4; b += 1) {
    const idx = 15 + (Math.abs(h0 + b * 92821) % 32);
    v[idx] += weight / 4;
  }
}

function simpleHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h << 5) - h + s.charCodeAt(i);
  return h | 0;
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function normalizeL2(arr: number[]): number[] {
  let s = 0;
  for (let i = 0; i < arr.length; i += 1) s += arr[i] * arr[i];
  if (s < 1e-9) return arr;
  const inv = 1 / Math.sqrt(s);
  return arr.map((x) => x * inv);
}
