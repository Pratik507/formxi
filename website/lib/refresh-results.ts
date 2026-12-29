import "server-only";
import { db, hasDatabase } from "./db";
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
  const { data: rows } = await sql
    .from("fixtures")
    .select("id, match_date, home, away, results(home_goals, away_goals)")
    .eq("league_id", id)
    .lt("match_date", today)
    .throwOnError();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped client, shape fixed by the select above
  const fixtures: Due[] = (rows as any[]).map(({ results, ...f }) => ({
    ...f,
    home_goals: results?.home_goals ?? null,
    away_goals: results?.away_goals ?? null,
  }));
  if (!fixtures.some((f) => f.home_goals === null)) return null;

  // Claim the check first so concurrent requests do not all fetch the same feed.
  const check = { league_id: id, checked_at: new Date(now).toISOString(), local_day: today };
  let { data: claimed } = await sql
    .from("feed_checks")
    .upsert(check, { onConflict: "league_id", ignoreDuplicates: true })
    .select("league_id")
    .throwOnError();
  if (!claimed?.length) {
    ({ data: claimed } = await sql
      .from("feed_checks")
      .update(check)
      .eq("league_id", id)
      .or(`checked_at.lte.${new Date(now - CHECK_EVERY).toISOString()},local_day.neq.${today}`)
      .select("league_id")
      .throwOnError());
  }
  if (!claimed?.length) {
    const { data } = await sql.from("feed_checks").select("note").eq("league_id", id).maybeSingle().throwOnError();
    return (data?.note as string | null) ?? null;
  }

  let note: string | null = null;
  try {
    const response = await fetch(feedUrl(code), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("Feed unavailable");
    const { data: aliasRows } = await sql.from("team_aliases").select("alias, club").eq("league_id", id).throwOnError();
    const aliases = new Map(aliasRows!.map((a) => [a.alias as string, a.club as string]));
    const { updates, conflicts } = reconcile((await response.json()).matches, aliases, fixtures);
    if (updates.length) {
      await sql
        .from("results")
        .upsert(
          updates.map((u) => ({
            fixture_id: u.id,
            home_goals: u.home,
            away_goals: u.away,
            observed_at: new Date(now).toISOString(),
            source_url: feedUrl(code),
          })),
          { onConflict: "fixture_id", ignoreDuplicates: true },
        )
        .throwOnError();
    }
    if (conflicts) note = "Some scores need review";
  } catch (error) {
    console.error(`Results refresh failed for league ${id}`, error);
    note = "Results unavailable";
  }
  await sql.from("feed_checks").update({ note }).eq("league_id", id).throwOnError();
  return note;
}

/** Returns true when at least one league is still waiting on a clean update. */
export async function refreshResults(now = Date.now()) {
  if (!hasDatabase()) return false; // nowhere to store them
  const { data: leagues } = await db().from("leagues").select("id, openfootball_code").order("position").throwOnError();
  const notes = await Promise.all(leagues!.map((l) => refreshLeague(l.id, l.openfootball_code, now)));
  return notes.some(Boolean);
}
