import DashboardView from "./dashboard-view";
import { requireUser } from "@/lib/auth";
import { loadDashboard, normalizeQuery, toClient, type RawSearchParams } from "@/lib/page-data";
import type { AuthProps, DashboardProps } from "@/lib/screen-data";

export default async function DashboardPage({ searchParams }: { searchParams: RawSearchParams }) {
  const actor = await requireUser();
  const props = await loadDashboard(actor, normalizeQuery(await searchParams));
  return <DashboardView {...toClient<DashboardProps & AuthProps>({ ...props, auth: { user: actor } })} />;
}
