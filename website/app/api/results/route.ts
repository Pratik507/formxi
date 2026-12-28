import { getResults } from "@/lib/data";
import { refreshResults } from "@/lib/refresh-results";

export const dynamic = "force-dynamic";

/** Stored results, checking OpenFootball first (at most every 30 min per league). */
export async function GET() {
  try {
    const pending = await refreshResults();
    return Response.json({ results: await getResults(), pending });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Results unavailable" }, { status: 503 });
  }
}
