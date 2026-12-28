export const COMPETITIONS: Record<number, { name: string; slug: string }> = {
  39: { name: "Premier League", slug: "english-premier-league" },
  140: { name: "La Liga", slug: "spanish-la-liga" },
  78: { name: "Bundesliga", slug: "bundesliga" },
  135: { name: "Serie A", slug: "italian-serie-a" },
  61: { name: "Ligue 1", slug: "french-ligue-1" },
  2: { name: "Champions League", slug: "uefa-champions-league" },
  3: { name: "Europa League", slug: "uefa-europa-league" },
};
export const COMPETITION_IDS = [39, 140, 78, 135, 61, 2, 3];
export const isMatchId = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{4,64}$/.test(v);
