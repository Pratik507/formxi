import "server-only";
import snapshotJson from "@/data/snapshot.json";
import { db, hasDatabase } from "./db";
import type { Club, Dataset, Game, Reports, Results } from "./types";

const snapshot = snapshotJson as unknown as Dataset & { reports: Reports };

export async function getGames(): Promise<Game[]> {
  if (!hasDatabase()) return snapshot.games;
  const { data } = await db()
    .from("fixtures")
    .select(
      "id, league_id, match_date, kickoff, home, away, reference_url, predictions(model, p_home, p_draw, p_away), goal_forecasts(xg_home, xg_away, btts_pct, lines, top_scores)",
    )
    .order("position")
    .throwOnError();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped client, shape fixed by the select above
  return (data as any[]).flatMap((r) => {
    const odds = Object.fromEntries(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (r.predictions as any[]).map((p) => [p.model, [p.p_home, p.p_draw, p.p_away]]),
    );
    const g = r.goal_forecasts;
    // Only fixtures with all three models and a goal forecast are shown.
    if (!odds.d1 || !odds.trial || !odds.v13 || !g) return [];
    return {
      id: r.id,
      league: r.league_id,
      date: r.match_date,
      start: r.kickoff ? Date.parse(r.kickoff) : null,
      home: r.home,
      away: r.away,
      reference: r.reference_url,
      d1: odds.d1,
      trial: odds.trial,
      v13: odds.v13,
      xg: [g.xg_home, g.xg_away],
      btts: g.btts_pct,
      lines: g.lines,
      top: g.top_scores,
    };
  });
}

export async function getClubs(): Promise<Record<string, Club>> {
  if (!hasDatabase()) return snapshot.clubs;
  const { data } = await db()
    .from("clubs")
    .select("name, league_id, kit, club_form(venue, form, goals_for, goals_against, both_scored, clean_sheets)")
    .order("name")
    .order("venue", { referencedTable: "club_form" })
    .throwOnError();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return Object.fromEntries((data as any[]).map((c) => [
    c.name,
    {
      league: c.league_id,
      kit: c.kit,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      views: (c.club_form as any[]).map((f) => ({ form: f.form, gf: f.goals_for, ga: f.goals_against, btts: f.both_scored, cs: f.clean_sheets })),
    },
  ]));
}

export async function getResults(): Promise<Results> {
  if (!hasDatabase()) return snapshot.results;
  const { data } = await db().from("results").select("*").throwOnError();
  return Object.fromEntries(
    data!.map((r) => [r.fixture_id, { home: r.home_goals, away: r.away_goals, observed: Date.parse(r.observed_at), source: r.source_url }]),
  );
}

export async function getDataset(): Promise<Dataset> {
  const [games, clubs, results] = await Promise.all([getGames(), getClubs(), getResults()]);
  return { games, clubs, results, sample: !hasDatabase() };
}

export async function getReports(): Promise<Reports> {
  if (!hasDatabase()) return snapshot.reports;
  const { data } = await db().from("reports").select("key, data").in("key", ["backtest", "experiments"]).throwOnError();
  return Object.fromEntries(data!.map((r) => [r.key, r.data])) as Reports;
}
