import "server-only";
import { db } from "./db";
import { isoDay, LEAGUE_ZONES, normalise } from "./football";

const CHECK_EVERY = 30 * 60 * 1000;
const feedUrl = (code: string) => `https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/${code}.1.json`;

type FeedMatch = { date?: string; team1?: unknown; team2?: unknown; status?: unknown; score?: { ft?: unknown } };
type Due = { id: string; match_date: string; home: string; away: string; home_goals: number | null; away_goals: number | null };

/** Matches a league's OpenFootball schedule against fixtures whose local day has passed. */
function reconcile(matches: FeedMatch[], aliases: Map<string, string>, fixtures: Due[]) {
  if (!Array.isArray(matches) || !matches.length) throw new Error("Missing schedule");
  const club = (name: unknown) => (typeof name === "string" ? aliases.get(normalise(name)) : undefined);
  const byPair = new Map<string, FeedMatch[]>();
  for (const m of matches) {
    const home = club(m?.team1);
    const away = club(m?.team2);
    if (!home || !away || home === away) continue;
    const key = `${home}|${away}`;
    byPair.set(key, [...(byPair.get(key) ?? []), m]);
  }
  const updates: { id: string; home: number; away: number }[] = [];
  let conflicts = 0;
  for (const f of fixtures) {
    const found = byPair.get(`${f.home}|${f.away}`);
    if (!found) continue;
    if (found.length !== 1 || found[0].date !== f.match_date) {
      conflicts++;
      continue;
    }
    const ft = found[0].score?.ft;
    const status = found[0].status;
    if (
      !Array.isArray(ft) ||
      ft.length !== 2 ||
      !ft.every((n) => Number.isInteger(n) && n >= 0 && n <= 99) ||
      (status && !["finished", "ft", "full-time", "played"].includes(String(status).toLowerCase()))
    )
      continue;
    const [home, away] = ft as number[];
    // A stored result is never overwritten; a different score is only flagged.
    if (f.home_goals !== null) {
      if (f.home_goals !== home || f.away_goals !== away) conflicts++;
      continue;
    }
    updates.push({ id: f.id, home, away });
  }
  return { updates, conflicts };
}

async function refreshLeague(id: number, code: string, now: number) {
  const sql = db();
  const today = isoDay(now, LEAGUE_ZONES[id]);
  const fixtures = await sql<Due[]>`
    select f.id, f.match_date::text as match_date, f.home, f.away, r.home_goals, r.away_goals
    from fixtures f left join results r on r.fixture_id = f.id
    where f.league_id = ${id} and f.match_date < ${today}`;
  if (!fixtures.some((f) => f.home_goals === null)) return null;

  // Claim the check first so concurrent requests do not all fetch the same feed.
  const claimed = await sql`
    insert into feed_checks (league_id, checked_at, local_day) values (${id}, ${new Date(now)}, ${today})
    on conflict (league_id) do update set checked_at = excluded.checked_at, local_day = excluded.local_day
    where feed_checks.checked_at <= ${new Date(now - CHECK_EVERY)} or feed_checks.local_day <> excluded.local_day
    returning league_id`;
  if (!claimed.length) {
    const [row] = await sql`select note from feed_checks where league_id = ${id}`;
    return (row?.note as string | null) ?? null;
  }

  let note: string | null = null;
  try {
    const response = await fetch(feedUrl(code), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("Feed unavailable");
    const aliasRows = await sql`select alias, club from team_aliases where league_id = ${id}`;
    const aliases = new Map(aliasRows.map((a) => [a.alias as string, a.club as string]));
    const { updates, conflicts } = reconcile((await response.json()).matches, aliases, fixtures);
    for (const u of updates) {
      await sql`
        insert into results (fixture_id, home_goals, away_goals, observed_at, source_url)
        values (${u.id}, ${u.home}, ${u.away}, ${new Date(now)}, ${feedUrl(code)})
        on conflict (fixture_id) do nothing`;
    }
    if (conflicts) note = "Some scores need review";
  } catch (error) {
    console.error(`Results refresh failed for league ${id}`, error);
    note = "Results unavailable";
  }
  await sql`update feed_checks set note = ${note} where league_id = ${id}`;
  return note;
}

/** Returns true when at least one league is still waiting on a clean update. */
export async function refreshResults(now = Date.now()) {
  const leagues = await db()`select id, openfootball_code from leagues order by position`;
  const notes = await Promise.all(leagues.map((l) => refreshLeague(l.id, l.openfootball_code, now)));
  return notes.some(Boolean);
}
