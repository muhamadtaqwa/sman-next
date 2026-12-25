import PresensiSiswaView from "./presensi-siswa-view";
import { requireUser } from "@/lib/auth";
import { loadStudentAttendance, normalizeQuery, toClient, type RawSearchParams } from "@/lib/page-data";
import type { AuthProps, StudentAttendanceProps } from "@/lib/screen-data";

export default async function PresensiSiswaPage({ searchParams }: { searchParams: RawSearchParams }) {
  const actor = await requireUser();
  const props = await loadStudentAttendance(actor, normalizeQuery(await searchParams));
  return <PresensiSiswaView {...toClient<StudentAttendanceProps & AuthProps>({ ...props, auth: { user: actor } })} />;
}
