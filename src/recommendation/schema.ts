/** SQLite DDL for local recommendation / collaborative-style modeling */

export const RECOMMENDATION_SCHEMA = `
CREATE TABLE IF NOT EXISTS tracks (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  album TEXT NOT NULL,
  genre TEXT NOT NULL,
  bpm REAL,
  key TEXT,
  energy REAL,
  danceability REAL,
  duration REAL NOT NULL,
  play_count INTEGER NOT NULL DEFAULT 0,
  skip_count INTEGER NOT NULL DEFAULT 0,
  last_played INTEGER,
  rating REAL
);

CREATE TABLE IF NOT EXISTS listening_sessions (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  completion_ratio REAL NOT NULL,
  source TEXT NOT NULL,
  FOREIGN KEY(track_id) REFERENCES tracks(id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_track ON listening_sessions(track_id);
CREATE INDEX IF NOT EXISTS idx_sessions_ts ON listening_sessions(timestamp);

CREATE TABLE IF NOT EXISTS user_preferences (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  genre_weights TEXT NOT NULL,
  artist_weights TEXT NOT NULL,
  bpm_min REAL NOT NULL,
  bpm_max REAL NOT NULL,
  energy_min REAL NOT NULL,
  energy_max REAL NOT NULL
);
`;
