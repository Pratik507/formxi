import { isMatchId } from "@/lib/competitions";
import { matchDetail } from "@/lib/sportscore";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isMatchId(id)) return Response.json({ error: "Bad match id" }, { status: 400 });
  try {
    return Response.json({ data: await matchDetail(id) });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Match details unavailable" }, { status: 502 });
  }
}
