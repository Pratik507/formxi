import { liveMatches } from "@/lib/sportscore";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ data: await liveMatches() });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Scores unavailable" }, { status: 502 });
  }
}
