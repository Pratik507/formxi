import { ModelStats } from "@/components/ModelStats";
import { getReports } from "@/lib/data";

export default async function Page() {
  return <ModelStats reports={await getReports()} />;
}
