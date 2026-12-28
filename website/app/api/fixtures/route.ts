import { COMPETITION_IDS } from "@/lib/competitions";
import { fixturesByDate } from "@/lib/sportscore";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const competition = Number(params.get("competition"));
  const date = params.get("date") ?? "";
  if (!COMPETITION_IDS.includes(competition) || !/^\d{4}-\d\d-\d\d$/.test(date)) {
    return Response.json({ error: "Bad competition or date" }, { status: 400 });
  }
  try {
    return Response.json({ data: await fixturesByDate(competition, date) });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Scores unavailable" }, { status: 502 });
  }
}
