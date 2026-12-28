import { TeamCompare } from "@/components/TeamCompare";

export default async function Page({ searchParams }: { searchParams: Promise<{ home?: string; away?: string }> }) {
  const { home, away } = await searchParams;
  return <TeamCompare home={home} away={away} />;
}
