import TimelineView from "./timeline-view";
import { requireUser } from "@/lib/auth";
import { loadTimeline, toClient } from "@/lib/page-data";
import type { Agenda, AuthProps } from "@/lib/screen-data";

export default async function TimelinePage() {
  const actor = await requireUser();
  const props = await loadTimeline();
  return <TimelineView {...toClient<{ timeline: Agenda[] } & AuthProps>({ ...props, auth: { user: actor } })} />;
}
