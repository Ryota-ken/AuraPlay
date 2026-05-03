import type { Track, UserPreferences } from "./types.js";

const BPM_PAD = 12;
const ENERGY_PAD = 0.06;

export function defaultPreferences(): UserPreferences {
  return {
    genre_weights: {},
    artist_weights: {},
    bpm_range: { min: 72, max: 148 },
    energy_range: { min: 0.08, max: 0.45 }
  };
}

export function applyPositiveEngagement(prefs: UserPreferences, track: Track, strength: number): UserPreferences {
  const next = clonePrefs(prefs);
  bumpWeight(next.genre_weights, track.genre, 0.15 * strength);
  bumpWeight(next.artist_weights, track.artist, 0.2 * strength);
  if (track.bpm != null) {
    next.bpm_range.min = Math.max(40, Math.min(next.bpm_range.min, track.bpm - BPM_PAD));
    next.bpm_range.max = Math.min(220, Math.max(next.bpm_range.max, track.bpm + BPM_PAD));
  }
  if (track.energy != null) {
    next.energy_range.min = Math.max(0, Math.min(next.energy_range.min, track.energy - ENERGY_PAD));
    next.energy_range.max = Math.min(1, Math.max(next.energy_range.max, track.energy + ENERGY_PAD));
  }
  return next;
}

export function applyStrongNegative(prefs: UserPreferences, track: Track): UserPreferences {
  const next = clonePrefs(prefs);
  bumpWeight(next.genre_weights, track.genre, -0.28);
  bumpWeight(next.artist_weights, track.artist, -0.18);
  return next;
}

function bumpWeight(map: Record<string, number>, key: string, delta: number): void {
  const k = key.trim().toLowerCase() || "unknown";
  map[k] = (map[k] ?? 0) + delta;
  if (Math.abs(map[k]) < 1e-4) delete map[k];
}

function clonePrefs(p: UserPreferences): UserPreferences {
  return {
    genre_weights: { ...p.genre_weights },
    artist_weights: { ...p.artist_weights },
    bpm_range: { ...p.bpm_range },
    energy_range: { ...p.energy_range }
  };
}
