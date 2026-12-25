import QrView from "./qr-view";
import { requireUser } from "@/lib/auth";
import { loadQr, toClient } from "@/lib/page-data";
import type { AuthProps, QrProps } from "@/lib/screen-data";

export default async function QrPage() {
  const actor = await requireUser();
  const props = await loadQr(actor);
  return <QrView {...toClient<QrProps & AuthProps>({ ...props, auth: { user: actor } })} />;
}
