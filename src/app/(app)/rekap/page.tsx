import RekapView from "./rekap-view";
import { Forbidden } from "@/components/forbidden";
import { requireUser } from "@/lib/auth";
import { loadRecap, toClient } from "@/lib/page-data";
import type { RecapProps } from "@/lib/screen-data";
import { HttpError } from "@/lib/validation";

export default async function RekapPage() {
  const actor = await requireUser();
  try {
    const props = await loadRecap(actor);
    return <RekapView {...toClient<RecapProps>(props)} />;
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return <Forbidden message={error.message} />;
    throw error;
  }
}
