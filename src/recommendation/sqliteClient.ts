export interface SQLiteClient {
  exec(sql: string, params?: Array<string | number | null>): Promise<void>;
  query<T>(sql: string, params?: Array<string | number | null>): Promise<T[]>;
}
