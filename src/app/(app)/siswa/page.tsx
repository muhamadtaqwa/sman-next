import SiswaView from "./siswa-view";
import { Forbidden } from "@/components/forbidden";
import { requireUser } from "@/lib/auth";
import { loadStudents, normalizeQuery, toClient, type RawSearchParams } from "@/lib/page-data";
import type { AuthProps, StudentListProps } from "@/lib/screen-data";
import { HttpError } from "@/lib/validation";

export default async function SiswaPage({ searchParams }: { searchParams: RawSearchParams }) {
  const actor = await requireUser();
  let props;
  try {
    props = await loadStudents(actor, normalizeQuery(await searchParams), false);
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return <Forbidden message={error.message} />;
    throw error;
  }
  return <SiswaView {...toClient<StudentListProps & AuthProps>({ ...props, auth: { user: actor } })} />;
}
