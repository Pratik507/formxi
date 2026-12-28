import "server-only";
import { db } from "./db";
import type { Club, Dataset, Game, Reports, Results } from "./types";

export async function getGames(): Promise<Game[]> {
  const sql = db();
  const rows = await sql`
    select f.id, f.league_id, f.match_date::text as date, f.kickoff, f.home, f.away, f.reference_url,
           array[d1.p_home, d1.p_draw, d1.p_away] as d1,
           array[tr.p_home, tr.p_draw, tr.p_away] as trial,
           array[v.p_home, v.p_draw, v.p_away] as v13,
           g.xg_home, g.xg_away, g.btts_pct, g.lines, g.top_scores
    from fixtures f
    join predictions d1 on d1.fixture_id = f.id and d1.model = 'd1'
    join predictions tr on tr.fixture_id = f.id and tr.model = 'trial'
    join predictions v on v.fixture_id = f.id and v.model = 'v13'
    join goal_forecasts g on g.fixture_id = f.id
    order by f.position`;
  return rows.map((r) => ({
    id: r.id,
    league: r.league_id,
    date: r.date,
    start: r.kickoff ? r.kickoff.getTime() : null,
    home: r.home,
    away: r.away,
    reference: r.reference_url,
    d1: r.d1,
    trial: r.trial,
    v13: r.v13,
    xg: [r.xg_home, r.xg_away],
    btts: r.btts_pct,
    lines: r.lines,
    top: r.top_scores,
  }));
}

export async function getClubs(): Promise<Record<string, Club>> {
  const sql = db();
  const rows = await sql`
    select c.name, c.league_id, c.kit, f.form, f.goals_for, f.goals_against, f.both_scored, f.clean_sheets
    from clubs c join club_form f on f.club = c.name
    order by c.name, f.venue`;
  const clubs: Record<string, Club> = {};
  for (const r of rows) {
    clubs[r.name] ??= { league: r.league_id, kit: r.kit, views: [] };
    clubs[r.name].views.push({ form: r.form, gf: r.goals_for, ga: r.goals_against, btts: r.both_scored, cs: r.clean_sheets });
  }
  return clubs;
}

export async function getResults(): Promise<Results> {
  const sql = db();
  const rows = await sql`select * from results`;
  return Object.fromEntries(
    rows.map((r) => [r.fixture_id, { home: r.home_goals, away: r.away_goals, observed: r.observed_at.getTime(), source: r.source_url }]),
  );
}

export async function getDataset(): Promise<Dataset> {
  const [games, clubs, results] = await Promise.all([getGames(), getClubs(), getResults()]);
  return { games, clubs, results };
}

export async function getReports(): Promise<Reports> {
  const sql = db();
  const rows = await sql`select key, data from reports where key in ('backtest', 'experiments')`;
  return Object.fromEntries(rows.map((r) => [r.key, r.data])) as Reports;
}
