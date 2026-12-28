import { notFound } from "next/navigation";
import { LiveBoard } from "@/components/LiveBoard";

export default async function Page({ params }: { params: Promise<{ id?: string[] }> }) {
  const { id } = await params;
  if (id && id.length > 1) notFound();
  return <LiveBoard />;
}
