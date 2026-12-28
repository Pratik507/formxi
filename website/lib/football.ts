// Pure helpers shared by server and browser.
import type { Game, Model, Result, Results } from "./types";

export const LEAGUES: Record<number, string> = { 39: "Premier League", 140: "La Liga", 78: "Bundesliga", 135: "Serie A", 61: "Ligue 1" };
export const LEAGUE_IDS = [39, 140, 78, 135, 61];
export const LEAGUE_ZONES: Record<number, string> = {
  39: "Europe/London",
  140: "Europe/Madrid",
  78: "Europe/Berlin",
  135: "Europe/Rome",
  61: "Europe/Paris",
};
export const TIME_ZONES: [string, string][] = [
  ["Asia/Kolkata", "IST"],
  ["UTC", "UTC"],
  ["Europe/London", "London"],
  ["Europe/Paris", "Paris"],
  ["America/New_York", "New York"],
];

export const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const pickIndex = (p: number[]) => p.indexOf(Math.max(...p));
export const outcomeIndex = (r: Pick<Result, "home" | "away">) => (r.home > r.away ? 0 : r.home === r.away ? 1 : 2);
export const percent = (x: number | null | undefined) => (x == null ? "\u2014" : (x * 100).toFixed(1) + "%");

export const formatDate = (value: number | string, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, ...options }).format(new Date(value));
/** YYYY-MM-DD in the given zone. */
export const isoDay = (value: number, timeZone: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);

export const dayLabel = (game: Game, zone: string, short = true) =>
  formatDate(game.start || game.date, game.start ? zone : "UTC", {
    weekday: short ? "long" : "short",
    day: "numeric",
    month: short ? "long" : "short",
  });
export const kickoffTime = (game: { start: number | null }, zone: string) =>
  game.start ? formatDate(game.start, zone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "Time TBC";

export const STATUSES = ["Upcoming", "Match window", "Results", "Awaiting"] as const;
export type Status = (typeof STATUSES)[number];

export function statusOf(game: Game, result: Result | undefined, now: number): Status {
  if (result) return "Results";
  if (game.start) return now < game.start ? "Upcoming" : now - game.start < 125 * 6e4 ? "Match window" : "Awaiting";
  return game.date < isoDay(now, LEAGUE_ZONES[game.league]) ? "Awaiting" : "Upcoming";
}

export function score(games: Game[], results: Results, model: Model) {
  const scored = games.filter((g) => results[g.id]);
  let correct = 0;
  let loss = 0;
  let brier = 0;
  for (const g of scored) {
    const p = g[model];
    const actual = outcomeIndex(results[g.id]);
    correct += +(pickIndex(p) === actual);
    loss -= Math.log(Math.max(1e-15, p[actual]));
    brier += p.reduce((sum, v, i) => sum + (v - +(i === actual)) ** 2, 0);
  }
  const n = scored.length;
  return { correct, n, accuracy: n ? correct / n : null, loss: n ? loss / n : null, brier: n ? brier / n : null };
}
