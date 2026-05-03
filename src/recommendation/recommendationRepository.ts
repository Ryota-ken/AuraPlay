import { RECOMMENDATION_SCHEMA } from "./schema.js";
import type { SQLiteClient } from "./sqliteClient.js";
import { defaultPreferences } from "./preferenceUpdates.js";
import type { ListeningSession, Track, UserPreferences } from "./types.js";

function rowTrack(r: Record<string, unknown>): Track {
  return {
    id: String(r.id),
    path: String(r.path),
    title: String(r.title),
    artist: String(r.artist),
    album: String(r.album),
    genre: String(r.genre),
    bpm: r.bpm == null ? null : Number(r.bpm),
    key: r.key == null ? null : String(r.key),
    energy: r.energy == null ? null : Number(r.energy),
    danceability: r.danceability == null ? null : Number(r.danceability),
    duration: Number(r.duration),
    play_count: Number(r.play_count),
    skip_count: Number(r.skip_count),
    last_played: r.last_played == null ? null : Number(r.last_played),
    rating: r.rating == null ? null : Number(r.rating)
  };
}

export class RecommendationRepository {
  public constructor(private readonly db: SQLiteClient) {}

  public async init(): Promise<void> {
    await this.db.exec(RECOMMENDATION_SCHEMA);
    const rows = await this.db.query<{ c: number }>("SELECT COUNT(*) as c FROM user_preferences WHERE id = 1", []);
    if (!rows.length || Number(rows[0].c) === 0) {
      const p = defaultPreferences();
      await this.savePreferences(p);
    }
  }

  public async getPreferences(): Promise<UserPreferences> {
    const rows = await this.db.query<{
      genre_weights: string;
      artist_weights: string;
      bpm_min: number;
      bpm_max: number;
      energy_min: number;
      energy_max: number;
    }>("SELECT * FROM user_preferences WHERE id = 1", []);
    if (!rows.length) return defaultPreferences();
    const r = rows[0];
    return {
      genre_weights: JSON.parse(r.genre_weights),
      artist_weights: JSON.parse(r.artist_weights),
      bpm_range: { min: r.bpm_min, max: r.bpm_max },
      energy_range: { min: r.energy_min, max: r.energy_max }
    };
  }

  public async savePreferences(p: UserPreferences): Promise<void> {
    await this.db.exec(
      `INSERT INTO user_preferences (id, genre_weights, artist_weights, bpm_min, bpm_max, energy_min, energy_max)
       VALUES (1, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         genre_weights = excluded.genre_weights,
         artist_weights = excluded.artist_weights,
         bpm_min = excluded.bpm_min,
         bpm_max = excluded.bpm_max,
         energy_min = excluded.energy_min,
         energy_max = excluded.energy_max`,
      [
        JSON.stringify(p.genre_weights),
        JSON.stringify(p.artist_weights),
        p.bpm_range.min,
        p.bpm_range.max,
        p.energy_range.min,
        p.energy_range.max
      ]
    );
  }

  public async listTracks(): Promise<Track[]> {
    const rows = await this.db.query<Record<string, unknown>>("SELECT * FROM tracks", []);
    return rows.map(rowTrack);
  }

  public async getTrack(id: string): Promise<Track | null> {
    const rows = await this.db.query<Record<string, unknown>>("SELECT * FROM tracks WHERE id = ?", [id]);
    return rows.length ? rowTrack(rows[0]) : null;
  }

  public async upsertTrack(track: Track): Promise<void> {
    await this.db.exec(
      `INSERT INTO tracks (
        id, path, title, artist, album, genre, bpm, key, energy, danceability, duration,
        play_count, skip_count, last_played, rating
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        path = excluded.path,
        title = excluded.title,
        artist = excluded.artist,
        album = excluded.album,
        genre = excluded.genre,
        bpm = excluded.bpm,
        key = excluded.key,
        energy = excluded.energy,
        danceability = excluded.danceability,
        duration = excluded.duration,
        play_count = excluded.play_count,
        skip_count = excluded.skip_count,
        last_played = excluded.last_played,
        rating = excluded.rating`,
      [
        track.id,
        track.path,
        track.title,
        track.artist,
        track.album,
        track.genre,
        track.bpm,
        track.key,
        track.energy,
        track.danceability,
        track.duration,
        track.play_count,
        track.skip_count,
        track.last_played,
        track.rating
      ]
    );
  }

  public async insertSession(session: ListeningSession): Promise<void> {
    await this.db.exec(
      `INSERT INTO listening_sessions (id, track_id, timestamp, completion_ratio, source)
       VALUES (?, ?, ?, ?, ?)`,
      [session.id, session.track_id, session.timestamp, session.completion_ratio, session.source]
    );
  }

  public async updateTrackCounters(
    trackId: string,
    patch: { play_count?: number; skip_count?: number; last_played?: number; rating?: number | null }
  ): Promise<void> {
    const sets: string[] = [];
    const vals: Array<string | number | null> = [];
    if (patch.play_count != null) {
      sets.push("play_count = ?");
      vals.push(patch.play_count);
    }
    if (patch.skip_count != null) {
      sets.push("skip_count = ?");
      vals.push(patch.skip_count);
    }
    if (patch.last_played != null) {
      sets.push("last_played = ?");
      vals.push(patch.last_played);
    }
    if (patch.rating !== undefined) {
      sets.push("rating = ?");
      vals.push(patch.rating);
    }
    if (!sets.length) return;
    vals.push(trackId);
    await this.db.exec(`UPDATE tracks SET ${sets.join(", ")} WHERE id = ?`, vals);
  }

  public async hadRepeatWithin24h(trackId: string, nowMs: number): Promise<boolean> {
    const since = nowMs - 24 * 60 * 60 * 1000;
    const rows = await this.db.query<{ c: number }>(
      `SELECT COUNT(*) as c FROM listening_sessions WHERE track_id = ? AND timestamp > ? AND completion_ratio > 0.5`,
      [trackId, since]
    );
    return rows.length > 0 && Number(rows[0].c) >= 2;
  }
}
