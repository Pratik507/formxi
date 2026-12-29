export type Model = "d1" | "trial" | "v13";
export type Probabilities = [home: number, draw: number, away: number];
export type GoalMarket = "match" | "home" | "away" | "margin" | "home_by" | "away_by";

export type Game = {
  id: string;
  league: number;
  /** Local match date, YYYY-MM-DD. */
  date: string;
  /** Kickoff in epoch ms, or null while unconfirmed. */
  start: number | null;
  home: string;
  away: string;
  reference: string | null;
  d1: Probabilities;
  trial: Probabilities;
  v13: Probabilities;
  xg: [number, number];
  btts: number;
  lines: Record<GoalMarket, number[]>;
  top: [home: number, away: number, pct: number][];
};

export type ClubView = { form: string; gf: number; ga: number; btts: number; cs: number };
/** views: all matches, home only, away only. */
export type Club = { league: number; kit: string; views: ClubView[] };

export type Result = { home: number; away: number; observed: number; source: string };
export type Results = Record<string, Result>;

export type Dataset = { games: Game[]; clubs: Record<string, Club>; results: Results; sample?: boolean };

export type LiveMatch = {
  id: string;
  lg: number | undefined;
  rank: number;
  home: string;
  away: string;
  status: string;
  live: boolean;
  finished: boolean;
  competition: string;
  country: string;
  start: number;
  statusText: string;
  minute: string;
  score: [number, number] | null;
  logos: (string | null)[];
  leagueLogo: string | null;
  /** Set by the server when the match is one of the forecast fixtures. */
  fixtureId?: string;
};

export type Player = { name: string; num: number | null; pos: string; cap: boolean };
export type Roster = { xi: Player[]; subs: Player[]; formation: string; coach: string; confirmed: boolean };
export type Incident = {
  goal: boolean;
  sub: boolean;
  type: string;
  who: string;
  on: string;
  off: string;
  side: "home" | "away" | null;
  time: number | string;
  at: (number | null)[];
};
export type MatchDetail = LiveMatch & {
  rosters: Roster[];
  incidents: Incident[];
  stats: { label: string; h: number; a: number; unit: string }[];
  round: string;
  venue: string;
  referee: string;
  updated: number;
};

export type Metric = {
  season: string;
  league: string | number;
  method: string;
  n: number;
  correct: number;
  accuracy: number;
  log_loss: number;
  brier: number;
};
export type UpdateRule = { correct: number; accuracy: number; log_loss: number; brier: number };
export type BacktestRow = { n: number; gains: number; losses: number; daily: UpdateRule; blend: UpdateRule; frozen: UpdateRule };
export type Reports = {
  backtest: { all: BacktestRow; league: Record<string, BacktestRow> };
  experiments: { metrics: Metric[] };
};
