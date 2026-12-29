import "server-only";
import snapshot from "@/data/snapshot.json";
import { db, hasDatabase } from "./db";
import { isoDay, LEAGUE_ZONES, normalise } from "./football";
import { COMPETITIONS, COMPETITION_IDS, isMatchId } from "./competitions";
import type { Incident, LiveMatch, MatchDetail, Player, Roster } from "./types";

const BASE = "https://sportscore.com/api/v1";
/* eslint-disable @typescript-eslint/no-explicit-any -- third-party payload, validated field by field */
type Raw = any;

const cache = new Map<string, { at: number; value: Promise<Raw> }>();

/** One upstream request per URL per 30 s, however many visitors are polling. */
async function load(url: string): Promise<Raw> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < 30_000) return hit.value;
  const value = fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12_000) }).then((r) => {
    if (!r.ok) throw new Error("Feed unavailable");
    return r.json();
  });
  if (cache.size >= 48) cache.delete(cache.keys().next().value!);
  cache.set(url, { at: Date.now(), value });
  value.catch(() => cache.delete(url));
  return value;
}

const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 130) : "");
const int = (v: unknown): number | null =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1000 ? (v as number) : /^\d{1,3}$/.test(text(v)) ? Number(v) : null;
const objects = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const logo = (v: unknown) =>
  /^https:\/\/img\.thesports\.com\/football\/(team|competition)\/[a-zA-Z0-9_.-]+$/.test(text(v)) ? (v as string) : null;

const bySlug = new Map(COMPETITION_IDS.map((id) => [COMPETITIONS[id].slug, id]));

function parseMatch(m: Raw): LiveMatch | null {
  if (!m || !text(m.home) || !text(m.away) || !text(m.competition) || !Number.isFinite(Date.parse(m.time))) return null;
  const fromUrl = text(m.url).match(/^\/football\/match\/[^/?#]+\/([\w-]+)\/?$/);
  const id = m.id == null ? fromUrl?.[1] : String(m.id);
  if (!isMatchId(id) || (fromUrl && id !== fromUrl[1])) return null;
  const lg = bySlug.get(m.competition_slug);
  const status = text(m.status);
  const live = status === "live";
  const finished = status === "finished";
  const home = int(m.home_score);
  const away = int(m.away_score);
  return {
    id,
    lg,
    rank: lg ? COMPETITION_IDS.indexOf(lg) : m.competition_popular ? 8 : 9,
    home: text(m.home),
    away: text(m.away),
    status,
    live,
    finished,
    competition: text(m.competition),
    country: text(m.country),
    start: Date.parse(m.time),
    statusText: text(m.status_text),
    minute: text(m.live_minute) || String(int(m.live_minute) ?? ""),
    score: home !== null && away !== null && (live || finished) ? [home, away] : null,
    logos: [logo(m.home_logo), logo(m.away_logo)],
    leagueLogo: logo(m.competition_logo),
  };
}

function parseList(payload: Raw, liveOnly: boolean, now = Date.now()): LiveMatch[] {
  if (payload?.sport !== "football" || !Array.isArray(payload.matches)) throw new Error("Scores are unavailable");
  const parsed = (payload.matches as Raw[]).map(parseMatch).filter((m): m is LiveMatch => m !== null);
  if (payload.matches.length && !parsed.length) throw new Error("Missing match identifiers");
  const unique = new Map<string, LiveMatch>();
  for (const m of parsed) {
    if (liveOnly && !m.live) continue;
    // Drop "live" entries with an impossible kickoff time.
    if (m.live && (m.start > now + 2 * 6e4 || now - m.start > 6 * 36e5)) continue;
    unique.set(m.id, m);
  }
  return [...unique.values()].sort(
    (a, b) => a.rank - b.rank || a.competition.localeCompare(b.competition) || a.start - b.start || a.home.localeCompare(b.home),
  );
}

async function lookups() {
  if (!hasDatabase()) {
    const fixtures = snapshot.games.map((g) => ({ ...g, league_id: g.league, kickoff: g.start ? new Date(g.start) : null }));
    return [snapshot.aliases, fixtures] as const;
  }
  const [{ data: aliases }, { data: fixtures }] = await Promise.all([
    db().from("team_aliases").select("league_id, alias, club").throwOnError(),
    db().from("fixtures").select("id, league_id, date:match_date, kickoff, home, away").throwOnError(),
  ]);
  return [aliases!, fixtures!.map((f) => ({ ...f, kickoff: f.kickoff ? new Date(f.kickoff) : null }))] as const;
}

/** Attach the forecast fixture each live match corresponds to, if there is exactly one. */
async function link<T extends LiveMatch>(matches: T[]): Promise<T[]> {
  if (!matches.some((m) => m.lg && LEAGUE_ZONES[m.lg])) return matches;
  const [aliasRows, fixtures] = await lookups();
  const aliases = new Map(aliasRows.map((a) => [`${a.league_id}|${a.alias}`, a.club as string]));
  return matches.map((m) => {
    if (!m.lg || !LEAGUE_ZONES[m.lg]) return m;
    const home = aliases.get(`${m.lg}|${normalise(m.home)}`);
    const away = aliases.get(`${m.lg}|${normalise(m.away)}`);
    const day = isoDay(m.start, LEAGUE_ZONES[m.lg]);
    const found = fixtures.filter(
      (f) =>
        f.league_id === m.lg &&
        f.home === home &&
        f.away === away &&
        f.date === day &&
        (!f.kickoff || Math.abs(f.kickoff.getTime() - m.start) <= 15 * 6e4),
    );
    return found.length === 1 ? { ...m, fixtureId: found[0].id as string } : m;
  });
}

export async function liveMatches() {
  return link(parseList(await load(`${BASE}/football/live/`), true));
}

export async function fixturesByDate(competition: number, date: string) {
  const url = `${BASE}/fixtures/?sport=football&date=${date}&competition=${COMPETITIONS[competition].slug}`;
  return link(parseList(await load(url), false));
}

const POSITION_ORDER: Record<string, number> = { G: 0, GK: 0, D: 1, M: 2, F: 3 };

function players(list: unknown): Player[] {
  const unique = new Map<string, Player>();
  for (const p of objects(list)) {
    const name = text(p.name);
    const num = int(p.number);
    if (name) unique.set(`${num}|${name}`, { name, num, pos: text(p.position), cap: p.captain === true });
  }
  return [...unique.values()];
}

function roster(lineups: Raw, side: "home" | "away"): Roster {
  const xi = players(lineups[`${side}_xi`]).sort((a, b) => (POSITION_ORDER[a.pos] ?? 4) - (POSITION_ORDER[b.pos] ?? 4));
  const starting = new Set(xi.map((p) => `${p.name}|${p.num}`));
  return {
    xi,
    subs: players(lineups[`${side}_subs`]).filter((p) => !starting.has(`${p.name}|${p.num}`)),
    formation: text(lineups[`${side}_formation`]),
    coach: text(lineups[`${side}_coach`]),
    confirmed: lineups.confirmed === true && xi.length === 11,
  };
}

export async function matchDetail(id: string): Promise<MatchDetail> {
  const payload = await load(`${BASE}/match/?sport=football&id=${id}`);
  const raw = payload?.match;
  const base = parseMatch(raw);
  if (payload?.sport !== "football" || !base || base.id !== id) throw new Error("Details unavailable for this match");
  const incidents: Incident[] = objects(raw.incidents)
    .map((i) => {
      const type = text(i.type);
      const side = i.side === "home" || i.side === "away" ? (i.side as "home" | "away") : null;
      return {
        goal: i.is_goal === true || (i.is_goal == null && /^(?:goal|own goal|penalty goal|goal \(penalty\))$/i.test(type)),
        sub: i.is_sub === true || type === "Substitution",
        type,
        who: text(i.player),
        on: text(i.player_in),
        off: text(i.player_out),
        side,
        time: int(i.time) ?? text(i.time),
        at: [int(i.home_score), int(i.away_score)],
      };
    })
    .filter((i) => i.type || i.goal || i.sub);
  const [linked] = await link([base]);
  return {
    ...linked,
    rosters: [roster(raw.lineups || {}, "home"), roster(raw.lineups || {}, "away")],
    incidents,
    stats: objects(raw.stats)
      .filter((s) => text(s.label) && int(s.home) !== null && int(s.away) !== null)
      .map((s) => ({ label: text(s.label), h: int(s.home)!, a: int(s.away)!, unit: s.suffix === "%" ? "%" : "" })),
    round: text(raw.round),
    venue: text(raw.venue),
    referee: text(raw.referee),
    updated: Date.parse(payload.updated),
  };
}
