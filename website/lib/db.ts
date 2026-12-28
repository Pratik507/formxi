import "server-only";
import postgres from "postgres";

const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  // prepare: false is required by Supabase's transaction pooler.
  globalForDb.sql ??= postgres(url, { prepare: false, max: Number(process.env.DATABASE_POOL_SIZE) || 5 });
  return globalForDb.sql;
}
