// Squad CSV parsing and lineup projection. Runs entirely in the browser.
export type Stat = "goals" | "assists" | "sot";
export const STATS: Stat[] = ["goals", "assists", "sot"];
export const POSITIONS = ["GK", "DEF", "MID", "FWD"];

type Appearance = { day: string; opponent: string; venue: string; minutes: number; start: number | null } & Record<Stat, number | null>;
type SquadPlayer = { id: string; name: string; team: string; pos: string; status: string; history: Appearance[] };
export type Squad = { teams: { name: string; players: SquadPlayer[] }[]; day: string };
export type Projected = SquadPlayer & { blocked: boolean; weight: number; minutes: number } & Record<Stat, { total: number | null; hits: number; n: number }>;

const FORMATIONS = [
  [1, 4, 3, 3],
  [1, 4, 4, 2],
  [1, 4, 5, 1],
  [1, 3, 4, 3],
  [1, 3, 5, 2],
  [1, 5, 3, 2],
  [1, 5, 4, 1],
];
export const MAX_CSV_BYTES = 5e5;

function rows(input: string) {
  if (input.length > MAX_CSV_BYTES) throw new Error("Choose a CSV under 500 KB.");
  const out: string[][] = [];
  let quoted = false;
  let row: string[] = [];
  let cell = "";
  for (let i = 0; i <= input.length; i++) {
    const c = input[i] ?? "\n";
    if (c === '"') {
      if (quoted && input[i + 1] === '"') {
        i++;
        cell += '"';
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(cell.trim());
      cell = "";
      if (c === "\n") {
        if (row.some(Boolean)) out.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw new Error("An entry has an unclosed quote.");
  return out;
}

const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export function parseSquad(input: string): Squad {
  const [header, ...body] = rows(input);
  const required = "match_day side team player_id player position played_on minutes started goals assists sot status".split(" ");
  if (!header || new Set(header).size !== header.length || !required.every((c) => header.includes(c))) {
    throw new Error("Use the column names in the example CSV.");
  }
  const teams: { name: string; players: SquadPlayer[] }[] = [
    { name: "", players: [] },
    { name: "", players: [] },
  ];
  const byId = new Map<string, SquadPlayer>();
  const venues = new Map<string, string>();
  let day: string | undefined;

  body.forEach((cells, index) => {
    const d: Record<string, string> = Object.fromEntries(header.map((name, i) => [name, cells[i]]));
    function check(ok: unknown, message: string): asserts ok {
      if (!ok) throw new Error(`Row ${index + 2} · ${message}`);
    }
    check(cells.length === header.length, "Column count differs from the header.");
    day ??= d.match_day;
    check(day === d.match_day && isDay(day), "Use one match date in YYYY-MM-DD.");
    const team = teams[["home", "away"].indexOf(d.side)];
    check(team && d.team && (!team.name || team.name === d.team), "Use one team for each side.");
    team.name = d.team;
    const id = d.player_id;
    const status = d.status || "Unknown";
    check(
      id && d.player && POSITIONS.includes(d.position) && ["Injured", "Suspended", "Unavailable", "Doubtful", "Available", "Unknown"].includes(status),
      "Check ID, name, position and status.",
    );
    if (!byId.has(id)) {
      const player = { id, name: d.player, team: d.team, pos: d.position, status, history: [] };
      byId.set(id, player);
      team.players.push(player);
    }
    const player = byId.get(id)!;
    check(player.team === d.team && player.name === d.player && player.pos === d.position && player.status === status, "Inconsistent player profile or duplicate ID.");
    if (!d.played_on) return;
    check(isDay(d.played_on) && d.played_on < day, "Appearances must precede match day.");
    check(!player.history.some((a) => a.day === d.played_on), "Duplicate appearance.");
    const venue = d.venue?.toLowerCase() || "";
    const key = d.side + d.played_on;
    check(["home", "away", ""].includes(venue) && (!venue || !venues.has(key) || venues.get(key) === venue), "Inconsistent venue.");
    if (venue) venues.set(key, venue);
    const number = (name: string, max: number) => {
      const v = d[name];
      if (v === "") return null;
      check(/^\d+$/.test(v) && +v <= max, `Check ${name}.`);
      return +v;
    };
    const minutes = number("minutes", 130);
    check(minutes !== null && minutes > 0, "An appearance needs minutes played.");
    player.history.push({
      day: d.played_on,
      opponent: d.opponent,
      venue,
      minutes,
      start: number("started", 1),
      goals: number("goals", 30),
      assists: number("assists", 30),
      sot: number("sot", 30),
    });
  });

  if (!teams.every((t) => t.name) || teams[0].name === teams[1].name) throw new Error("Include two distinct teams.");
  return { teams, day: day! };
}

export function project(team: Squad["teams"][number], excluded: string[], excludeDoubtful: boolean, venue: string) {
  const teamDays = [...new Set(team.players.flatMap((p) => p.history.map((a) => a.day)))].sort().reverse().slice(0, 10);
  const players: Projected[] = team.players
    .map((p) => {
      const recent = [...p.history].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 10);
      const history = recent.filter((a) => !venue || venue === a.venue);
      const stats = Object.fromEntries(
        STATS.map((s) => {
          const known = history.filter((a) => a[s] != null);
          return [s, { total: known.length ? known.reduce((sum, a) => sum + a[s]!, 0) : null, hits: known.filter((a) => a[s]! > 0).length, n: known.length }];
        }),
      ) as Pick<Projected, Stat>;
      const blocked = ["Injured", "Suspended", "Unavailable"].includes(p.status) || (excludeDoubtful && p.status === "Doubtful") || excluded.includes(p.id);
      const weight =
        teamDays.reduce((sum, day, i) => {
          const a = recent.find((x) => x.day === day);
          return a ? sum + 0.84 ** i * (0.64 * +(a.start === 1) + 0.36 * Math.min(1, a.minutes / 90)) : sum;
        }, 0) * (p.status === "Doubtful" ? 0.7 : 1);
      return { ...p, blocked, weight: +weight.toFixed(5), minutes: recent.reduce((sum, a) => sum + a.minutes, 0), history, ...stats };
    })
    .sort((a, b) => b.weight - a.weight || b.minutes - a.minutes || a.id.localeCompare(b.id, undefined, { numeric: true }));

  let best = -1;
  let xi: Projected[] = [];
  let shape = "";
  for (const formation of FORMATIONS) {
    const line = POSITIONS.map((pos, i) => players.filter((p) => p.pos === pos && !p.blocked && p.minutes).slice(0, formation[i])).flat();
    if (line.length !== 11) continue;
    const total = line.reduce((sum, p) => sum + p.weight, 0);
    if (total > best) {
      best = total;
      xi = line;
      shape = formation.slice(1).join("-");
    }
  }

  const leaders = STATS.map(
    (s) =>
      xi
        .filter((p) => p[s].n >= 3 && p[s].hits)
        .sort((a, b) => (b[s].hits + 1) / (b[s].n + 2) - (a[s].hits + 1) / (a[s].n + 2) || b[s].total! - a[s].total! || b.minutes - a.minutes)[0],
  );
  return { players, xi, shape, leaders };
}
