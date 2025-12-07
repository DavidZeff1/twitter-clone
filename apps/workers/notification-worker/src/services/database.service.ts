import { Pool } from "pg";
import { config } from "../config";

export const pool = new Pool({
  connectionString: config.database.url,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on("error", (err) => {
  console.error("[Database] Pool error:", err.message);
});

export async function query<T>(text: string, params?: unknown[]): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}

export async function closeDatabase(): Promise<void> {
  await pool.end();
  console.log("[Database] Pool closed");
}
