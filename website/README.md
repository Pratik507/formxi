# FormXI (Next.js)

Next.js App Router version of the static site in the repository root, with a Postgres backend meant for Supabase.

## Run without a database

`npm install && npm run dev`. Without the Supabase keys the app serves the copy of the data in `data/snapshot.json`.
Live scores still work; full-time results are not fetched or saved.

## Set up the database (Supabase free tier)

1. Create a project at supabase.com.
2. In the SQL Editor, paste all of `supabase/dump.sql` and run it once.
3. Copy `.env.example` to `.env` and fill in the project URL, publishable key and secret key
   (**Project Settings → API Keys**). The secret key is used only on the server.
4. `npm install && npm run dev`, then open http://localhost:3000.

Free projects are paused after about a week without activity; resume them from the dashboard.
On Vercel, set the project's Root Directory to `website` and add the three variables from `.env.example`.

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
  The app uses the secret key, only on the server.

Forecasts are data only. Model training is not part of this repository.
