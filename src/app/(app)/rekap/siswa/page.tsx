import RekapSiswaView from "./rekap-siswa-view";
import { Forbidden } from "@/components/forbidden";
import { requireUser } from "@/lib/auth";
import { loadStudents, normalizeQuery, toClient, type RawSearchParams } from "@/lib/page-data";
import type { StudentListProps } from "@/lib/screen-data";
import { HttpError } from "@/lib/validation";

export default async function RekapSiswaPage({ searchParams }: { searchParams: RawSearchParams }) {
  const actor = await requireUser();
  try {
    const props = await loadStudents(actor, normalizeQuery(await searchParams), true);
    return <RekapSiswaView {...toClient<StudentListProps>(props)} />;
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return <Forbidden message={error.message} />;
    throw error;
  }
}
