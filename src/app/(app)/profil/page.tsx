import ProfilView from "./profil-view";
import { requireUser } from "@/lib/auth";
import { toClient } from "@/lib/page-data";
import type { AuthProps } from "@/lib/screen-data";

export default async function ProfilPage() {
  const actor = await requireUser();
  return <ProfilView {...toClient<AuthProps>({ auth: { user: actor } })} />;
}
