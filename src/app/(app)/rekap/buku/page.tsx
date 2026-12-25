import RekapBukuView from "./rekap-buku-view";
import { Forbidden } from "@/components/forbidden";
import { requireUser } from "@/lib/auth";
import { loadRecap, toClient } from "@/lib/page-data";
import type { BookRecap, RecapProps } from "@/lib/screen-data";
import { HttpError } from "@/lib/validation";

export default async function RekapBukuPage() {
  const actor = await requireUser();
  let props;
  try {
    props = await loadRecap(actor, "Buku");
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return <Forbidden message={error.message} />;
    throw error;
  }
  return <RekapBukuView {...toClient<RecapProps<BookRecap>>(props)} />;
}
