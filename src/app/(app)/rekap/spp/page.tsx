import RekapSppView from "./rekap-spp-view";
import { Forbidden } from "@/components/forbidden";
import { requireUser } from "@/lib/auth";
import { loadRecap, toClient } from "@/lib/page-data";
import type { RecapProps, SppRecap } from "@/lib/screen-data";
import { HttpError } from "@/lib/validation";

export default async function RekapSppPage() {
  const actor = await requireUser();
  let props;
  try {
    props = await loadRecap(actor, "SPP");
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return <Forbidden message={error.message} />;
    throw error;
  }
  return <RekapSppView {...toClient<RecapProps<SppRecap>>(props)} />;
}
