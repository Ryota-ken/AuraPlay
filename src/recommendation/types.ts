export interface Track {
  id: string;
  path: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  bpm: number | null;
  key: string | null;
  energy: number | null;
  danceability: number | null;
  duration: number;
  play_count: number;
  skip_count: number;
  last_played: number | null;
  rating: number | null;
}

export interface ListeningSession {
  id: string;
  track_id: string;
  timestamp: number;
  completion_ratio: number;
  source: string;
}

export interface UserPreferences {
  genre_weights: Record<string, number>;
  artist_weights: Record<string, number>;
  bpm_range: { min: number; max: number };
  energy_range: { min: number; max: number };
}

export interface PlayContext {
  /** Wall-clock time used for time-of-day mood biasing */
  now?: Date;
  /** Desired queue length */
  queueLength?: number;
  trackIdsToExclude?: string[];
  /** Optional seed for vector alignment */
  seedTrackId?: string;
}

export type PlaySignal =
  | {
      kind: "progress";
      completionRatio: number;
      elapsedSeconds: number;
      source?: string;
    }
  | { kind: "repeat_within_24h"; source?: string }
  | { kind: "manual_rating"; rating: number };

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
}

/** Raw features computed on import (before persistence) */
export interface ExtractedFeatures {
  bpm: number | null;
  energy: number | null;
  danceability: number | null;
  key: string | null;
  genre: string;
}
