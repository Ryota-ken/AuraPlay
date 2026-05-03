import { preferencesToTasteVector, trackToFeatureVector } from "./featureVector.js";
import type { Track, UserPreferences } from "./types.js";

export function cosineSimilarity(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) s += a[i] * b[i];
  return s;
}

/**
 * Time-of-day biasing: morning boosts energy/BPM dims; night softens them.
 * Operates on a copy of the taste vector for scoring.
 */
export function applyTimeOfDayBias(taste: number[], date: Date): number[] {
  const hour = date.getHours();
  const out = taste.slice();
  let energyBoost = 0;
  let bpmBoost = 0;
  if (hour >= 6 && hour < 12) {
    energyBoost = 0.08;
    bpmBoost = 0.06;
  } else if (hour >= 22 || hour < 6) {
    energyBoost = -0.1;
    bpmBoost = -0.08;
  }
  out[12] = clamp01(out[12] + energyBoost);
  out[13] = clamp01(out[13] + bpmBoost);
  return normalizeL2(out);
}

export function blendTasteWithSeed(
  prefs: UserPreferences,
  seed: Track | null,
  seedWeight: number,
  contextNow: Date
): number[] {
  const base = preferencesToTasteVector(prefs);
  const biased = applyTimeOfDayBias(base, contextNow);
  if (!seed) return biased;
  const sv = trackToFeatureVector(seed);
  const w = Math.max(0, Math.min(1, seedWeight));
  const out = biased.map((x, i) => (1 - w) * x + w * sv[i]);
  return normalizeL2(out);
}

export function scoreTrackAgainstTaste(track: Track, taste: number[]): number {
  const tv = trackToFeatureVector(track);
  return cosineSimilarity(taste, tv);
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function normalizeL2(v: number[]): number[] {
  let s = 0;
  for (let i = 0; i < v.length; i += 1) s += v[i] * v[i];
  if (s < 1e-9) return v;
  const inv = 1 / Math.sqrt(s);
  return v.map((x) => x * inv);
}
