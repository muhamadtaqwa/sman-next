import GuruView from "./guru-view";
import { Forbidden } from "@/components/forbidden";
import { requireUser } from "@/lib/auth";
import { loadGurus, toClient } from "@/lib/page-data";
import type { AuthProps, Teacher } from "@/lib/screen-data";
import { HttpError } from "@/lib/validation";

export default async function GuruPage() {
  const actor = await requireUser();
  let props;
  try {
    props = await loadGurus(actor);
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return <Forbidden message={error.message} />;
    throw error;
  }
  return <GuruView {...toClient<{ gurus: Teacher[] } & AuthProps>({ ...props, auth: { user: actor } })} />;
}
