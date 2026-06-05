import { Pool, type QueryResultRow } from "pg";
import type { LegacyRow } from "./types.js";
import { quoteIdentifier } from "./sql.js";

export class LegacyClient {
  private readonly pool: Pool;

  constructor(connectionString = requiredEnv("LEGACY_DATABASE_URL")) {
    this.pool = new Pool({ connectionString, max: 4 });
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values: unknown[] = [],
  ): Promise<T[]> {
    const result = await this.pool.query<T>(text, values);
    return result.rows;
  }

  async fetchTableBatch(
    table: string,
    orderColumn = "id",
    afterId: string | undefined,
    limit: number,
    whereSql?: string,
  ): Promise<LegacyRow[]> {
    const tableSql = quoteIdentifier(table);
    const orderSql = quoteIdentifier(orderColumn);
    const filters = [
      afterId === undefined ? undefined : `${orderSql}::text > $1`,
      whereSql ? `(${whereSql})` : undefined,
    ].filter(Boolean);
    const values = afterId === undefined ? [limit] : [afterId, limit];
    const limitParam = afterId === undefined ? "$1" : "$2";
    return this.query(
      `SELECT * FROM ${tableSql}${filters.length ? ` WHERE ${filters.join(" AND ")}` : ""} ORDER BY ${orderSql}::text LIMIT ${limitParam}`,
      values,
    );
  }

  async count(table: string, whereSql?: string): Promise<number> {
    const rows = await this.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM ${quoteIdentifier(table)}${whereSql ? ` WHERE ${whereSql}` : ""}`,
    );
    return Number(rows[0]?.count ?? 0);
  }

  async tableExists(table: string): Promise<boolean> {
    const rows = await this.query<{ exists: boolean }>(
      "SELECT to_regclass($1) IS NOT NULL AS exists",
      [table],
    );
    return rows[0]?.exists ?? false;
  }
}

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}
