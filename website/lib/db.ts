import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const globalForDb = globalThis as unknown as { supabase?: SupabaseClient };

/** Without the Supabase keys the app serves the bundled copy in data/snapshot.json. */
export const hasDatabase = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

/** Server-only client. The secret key bypasses row level security, which has no policies. */
export function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase keys are not set. See .env.example.");
  globalForDb.supabase ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  return globalForDb.supabase;
}
