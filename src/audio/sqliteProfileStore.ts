import type { DeviceEQProfile } from "./types.js";

export interface SQLiteClient {
  exec(sql: string, params?: Array<string | number>): Promise<void>;
  query<T>(sql: string, params?: Array<string | number>): Promise<T[]>;
}

export class SQLiteEQProfileStore {
  private readonly tableName = "eq_profiles";

  public constructor(private readonly db: SQLiteClient) {}

  public async init(): Promise<void> {
    await this.db.exec(
      `CREATE TABLE IF NOT EXISTS ${this.tableName} (
        device_id TEXT PRIMARY KEY,
        device_name TEXT NOT NULL,
        headset_profile TEXT NOT NULL,
        eq_bands_json TEXT NOT NULL,
        gain_db REAL NOT NULL,
        user_overridden_bands_json TEXT NOT NULL,
        updated_at_epoch_ms INTEGER NOT NULL
      )`
    );
  }

  public async upsertProfile(profile: DeviceEQProfile): Promise<void> {
    await this.db.exec(
      `INSERT INTO ${this.tableName} (
        device_id, device_name, headset_profile, eq_bands_json,
        gain_db, user_overridden_bands_json, updated_at_epoch_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(device_id) DO UPDATE SET
        device_name = excluded.device_name,
        headset_profile = excluded.headset_profile,
        eq_bands_json = excluded.eq_bands_json,
        gain_db = excluded.gain_db,
        user_overridden_bands_json = excluded.user_overridden_bands_json,
        updated_at_epoch_ms = excluded.updated_at_epoch_ms`,
      [
        profile.deviceId,
        profile.deviceName,
        profile.headsetProfile,
        JSON.stringify(profile.eqBands),
        profile.gainDb,
        JSON.stringify(profile.userOverriddenBands),
        profile.updatedAtEpochMs
      ]
    );
  }

  public async getProfile(deviceId: string): Promise<DeviceEQProfile | null> {
    const rows = await this.db.query<{
      device_id: string;
      device_name: string;
      headset_profile: DeviceEQProfile["headsetProfile"];
      eq_bands_json: string;
      gain_db: number;
      user_overridden_bands_json: string;
      updated_at_epoch_ms: number;
    }>(
      `SELECT
        device_id, device_name, headset_profile, eq_bands_json,
        gain_db, user_overridden_bands_json, updated_at_epoch_ms
      FROM ${this.tableName}
      WHERE device_id = ?`,
      [deviceId]
    );

    if (!rows.length) {
      return null;
    }

    const row = rows[0];
    return {
      deviceId: row.device_id,
      deviceName: row.device_name,
      headsetProfile: row.headset_profile,
      eqBands: JSON.parse(row.eq_bands_json),
      gainDb: row.gain_db,
      userOverriddenBands: JSON.parse(row.user_overridden_bands_json),
      updatedAtEpochMs: row.updated_at_epoch_ms
    };
  }
}
