import PembayaranView from "./pembayaran-view";
import { Forbidden } from "@/components/forbidden";
import { requireUser } from "@/lib/auth";
import { loadBilling, normalizeQuery, toClient, type RawSearchParams } from "@/lib/page-data";
import type { AuthProps, BillingProps } from "@/lib/screen-data";
import { HttpError } from "@/lib/validation";

export default async function PembayaranPage({ searchParams }: { searchParams: RawSearchParams }) {
  const actor = await requireUser();
  let props;
  try {
    props = await loadBilling(actor, normalizeQuery(await searchParams));
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return <Forbidden message={error.message} />;
    throw error;
  }
  return <PembayaranView {...toClient<BillingProps & AuthProps>({ ...props, auth: { user: actor } })} />;
}
