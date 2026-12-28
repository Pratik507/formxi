// Throwaway local Postgres (PGlite) loaded from supabase/dump.sql, so the app
// can run before a Supabase project exists. Data is lost when it stops.
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const port = Number(process.env.PGPORT) || 54329;
const db = await PGlite.create();
await db.exec(await readFile(new URL("../supabase/dump.sql", import.meta.url), "utf8"));
const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port, maxConnections: 10 });
await server.start();
console.log(`DATABASE_URL=postgres://postgres:postgres@127.0.0.1:${port}/postgres`);
