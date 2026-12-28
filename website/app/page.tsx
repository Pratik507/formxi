import { MatchBoard } from "@/components/MatchBoard";
import { STATUSES } from "@/lib/football";

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return <MatchBoard initialTab={STATUSES.find((s) => s === tab)} />;
}
