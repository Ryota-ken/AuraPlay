import {
  applyPositiveEngagement,
  applyStrongNegative,
  defaultPreferences
} from "./preferenceUpdates.js";
import { RecommendationRepository } from "./recommendationRepository.js";
import { blendTasteWithSeed, scoreTrackAgainstTaste } from "./similarity.js";
import type { PlayContext, Playlist, PlaySignal, Track, UserPreferences } from "./types.js";
import type { SQLiteClient } from "./sqliteClient.js";

/**
 * Offline collaborative-style recommender: cosine similarity on handcrafted audio/taste vectors,
 * preference learning from sessions, time-of-day biasing, 60% familiar / 40% discovery queue blend.
 */
export class LocalRecommender {
  private readonly repo: RecommendationRepository;

  public constructor(db: SQLiteClient) {
    this.repo = new RecommendationRepository(db);
  }

  public async init(): Promise<void> {
    await this.repo.init();
  }

  public async generateQueue(context: PlayContext): Promise<Track[]> {
    const now = context.now ?? new Date();
    const targetLen = context.queueLength ?? 20;
    const exclude = new Set(context.trackIdsToExclude ?? []);
    const all = (await this.repo.listTracks()).filter((t) => !exclude.has(t.id));
    if (!all.length) return [];

    const prefs = await this.repo.getPreferences();
    const seed = context.seedTrackId ? await this.repo.getTrack(context.seedTrackId) : null;
    const taste = blendTasteWithSeed(prefs, seed, seed ? 0.35 : 0, now);

    const scored = all.map((t) => ({
      t,
      s: scoreTrackAgainstTaste(t, taste) + this.artistAffinityBoost(t, prefs)
    }));
    scored.sort((a, b) => b.s - a.s);
    const ranked = scored.map((x) => x.t);

    const familiarPool = ranked.filter((t) => t.play_count >= 2);
    const discoveryPool = ranked.filter((t) => t.play_count < 2);

    const familiarTarget = Math.ceil(targetLen * 0.6);
    const out: Track[] = [];

    for (const t of familiarPool) {
      if (out.length >= familiarTarget || out.length >= targetLen) break;
      if (out.some((x) => x.id === t.id)) continue;
      out.push(t);
    }
    for (const t of discoveryPool) {
      if (out.length >= targetLen) break;
      if (out.some((x) => x.id === t.id)) continue;
      out.push(t);
    }
    for (const t of ranked) {
      if (out.length >= targetLen) break;
      if (out.some((x) => x.id === t.id)) continue;
      out.push(t);
    }
    return out.slice(0, targetLen);
  }

  public async updateSignal(trackId: string, signal: PlaySignal): Promise<void> {
    const track = await this.repo.getTrack(trackId);
    if (!track) return;

    let prefs = await this.repo.getPreferences();
    const now = Date.now();

    if (signal.kind === "progress") {
      await this.repo.insertSession({
        id: newId("sess"),
        track_id: trackId,
        timestamp: now,
        completion_ratio: signal.completionRatio,
        source: signal.source ?? "local"
      });

      const skippedEarly = signal.elapsedSeconds < 30 && signal.completionRatio < 0.2;
      if (skippedEarly) {
        prefs = applyStrongNegative(prefs, track);
        await this.repo.updateTrackCounters(trackId, {
          skip_count: track.skip_count + 1,
          last_played: now
        });
      } else if (signal.completionRatio >= 0.8) {
        prefs = applyPositiveEngagement(prefs, track, 1);
        await this.repo.updateTrackCounters(trackId, {
          play_count: track.play_count + 1,
          last_played: now
        });
      } else {
        await this.repo.updateTrackCounters(trackId, { last_played: now });
      }

      if (!skippedEarly && signal.completionRatio >= 0.5) {
        const repeated = await this.repo.hadRepeatWithin24h(trackId, now);
        if (repeated) prefs = applyPositiveEngagement(prefs, track, 1.2);
      }
    } else if (signal.kind === "repeat_within_24h") {
      prefs = applyPositiveEngagement(prefs, track, 1.8);
      await this.repo.insertSession({
        id: newId("sess"),
        track_id: trackId,
        timestamp: now,
        completion_ratio: 1,
        source: signal.source ?? "repeat"
      });
      await this.repo.updateTrackCounters(trackId, { last_played: now, play_count: track.play_count + 1 });
    } else if (signal.kind === "manual_rating") {
      await this.repo.updateTrackCounters(trackId, { rating: signal.rating });
      if (signal.rating >= 4) {
        prefs = applyPositiveEngagement(prefs, track, 0.35 * (signal.rating - 3));
      } else if (signal.rating <= 2) {
        prefs = applyStrongNegative(prefs, track);
      }
    }

    await this.repo.savePreferences(prefs);
  }

  public async buildAutoPlaylist(name: string, seedTrackId: string): Promise<Playlist> {
    const seed = await this.repo.getTrack(seedTrackId);
    const prefs = seed ? await this.repo.getPreferences() : defaultPreferences();
    const taste = blendTasteWithSeed(prefs, seed, seed ? 0.5 : 0, new Date());
    const tracks = await this.repo.listTracks();
    const scored = tracks
      .filter((t) => t.id !== seedTrackId)
      .map((t) => ({ t, s: scoreTrackAgainstTaste(t, taste) + this.artistAffinityBoost(t, prefs) }));
    scored.sort((a, b) => b.s - a.s);
    const body = scored.slice(0, 39).map((x) => x.t.id);
    const trackIds = seed ? [seedTrackId, ...body] : body;
    return { id: newId("pl"), name, trackIds };
  }

  private artistAffinityBoost(track: Track, prefs: UserPreferences): number {
    const w = prefs.artist_weights[track.artist.trim().toLowerCase()] ?? 0;
    return w * 0.012;
  }
}

export { LocalRecommender as LocalCollaborativeEngine };

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
