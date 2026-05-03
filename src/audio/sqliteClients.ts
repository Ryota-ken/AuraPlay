import type { SQLiteClient } from "./sqliteProfileStore.js";

type Row = Record<string, unknown>;

export class InMemorySQLiteClient implements SQLiteClient {
  private readonly tables = new Map<string, Map<string, Row>>();

  public async exec(sql: string, params: Array<string | number> = []): Promise<void> {
    if (sql.includes("CREATE TABLE")) {
      const tableName = "eq_profiles";
      if (!this.tables.has(tableName)) {
        this.tables.set(tableName, new Map());
      }
      return;
    }

    if (sql.includes("INSERT INTO eq_profiles")) {
      const [deviceId, deviceName, headsetProfile, eqBandsJson, gainDb, userOverriddenBandsJson, updatedAtEpochMs] =
        params;
      const table = this.mustGetTable("eq_profiles");
      table.set(String(deviceId), {
        device_id: deviceId,
        device_name: deviceName,
        headset_profile: headsetProfile,
        eq_bands_json: eqBandsJson,
        gain_db: gainDb,
        user_overridden_bands_json: userOverriddenBandsJson,
        updated_at_epoch_ms: updatedAtEpochMs
      });
      return;
    }
  }

  public async query<T>(sql: string, params: Array<string | number> = []): Promise<T[]> {
    if (sql.includes("FROM eq_profiles WHERE device_id = ?")) {
      const table = this.mustGetTable("eq_profiles");
      const row = table.get(String(params[0]));
      return row ? ([row] as T[]) : [];
    }
    return [];
  }

  private mustGetTable(name: string): Map<string, Row> {
    const table = this.tables.get(name);
    if (!table) {
      throw new Error(`Table ${name} not initialized.`);
    }
    return table;
  }
}
