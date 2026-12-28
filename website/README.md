# FormXI (Next.js)

Next.js App Router version of the static site in the repository root, with a Postgres backend meant for Supabase.

## Move the data into Supabase

1. Create an empty Supabase project.
2. Load `supabase/dump.sql`, either by pasting it into the SQL Editor or with
   `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/dump.sql`.
3. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to your connection string.
4. `npm install && npm run dev`, then open http://localhost:3000.

On Vercel, set the project's Root Directory to `website` and add `DATABASE_URL`.

## Run without Supabase

In one terminal run `npm run db:local` (an in-memory Postgres loaded from the dump).
In another, set these two variables and run `npm run dev`:

```
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/postgres
DATABASE_POOL_SIZE=1
```

## Layout

| Path | Contents |
| --- | --- |
| `app/` | Pages: `/`, `/live`, `/teams`, `/squad`, `/stats`, `/saved` |
| `app/api/` | `dataset`, `results`, `live`, `fixtures`, `matches/[id]` |
| `components/` | UI |
| `lib/` | Database queries, results refresh, SportScore parsing, squad projection |
| `supabase/dump.sql` | Schema and data |

## Differences from the static site

- Full-time results are fetched by the server and stored once in `results`, instead of in each visitor's browser.
- The browser gets live scores from this app's API, which caches SportScore for 30 seconds.
- Sections have real URLs. Old `#live` links redirect.
- Saved matches and time zone are still stored in the browser. There are no user accounts.
- Every table has row level security on with no policies, so Supabase's public API keys cannot access them.
  The app uses the direct connection string. Keep it server-side.

Forecasts are data only. Model training is not part of this repository.
