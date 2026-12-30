import pg from "pg";
import { record, shorten } from "./trace.js";

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
pool.on("error", (err) => console.error("Postgres:", err.message));

const UNIQUE_VIOLATION = "23505";
export const isDuplicate = (err: unknown) => (err as { code?: string }).code === UNIQUE_VIOLATION;

// Runs a query and records it. "about" adds details for the side panel.
export async function query<Row extends pg.QueryResultRow>(
  type: string,
  sql: string,
  params: unknown[],
  about: (rows: Row[]) => Record<string, unknown> = () => ({}),
  always: Record<string, unknown> = {}, // recorded even when the query fails
): Promise<Row[]> {
  const start = performance.now();
  const values = params.map((value, i) => `$${i + 1} = ${shorten(value)}`).join("\n");
  const code = values ? `${sql}\n\n${values}` : sql;
  const ms = () => Number((performance.now() - start).toFixed(2));
  try {
    const { rows } = await pool.query<Row>(sql, params);
    record({ type, ok: true, ms: ms(), code, count: rows.length, ...always, ...about(rows) });
    return rows;
  } catch (err) {
    record({ type, ok: false, ms: ms(), code, duplicate: isDuplicate(err), ...always });
    throw err;
  }
}
