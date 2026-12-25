import RppView from "./rpp-view";
import { Forbidden } from "@/components/forbidden";
import { requireUser } from "@/lib/auth";
import { loadRpp, toClient } from "@/lib/page-data";
import type { LessonPlan, Teacher } from "@/lib/screen-data";
import { HttpError } from "@/lib/validation";

export default async function RppPage() {
  const actor = await requireUser();
  try {
    const props = await loadRpp(actor);
    return (
      <RppView
        {...toClient<{
          rpps: LessonPlan[];
          gurus: Pick<Teacher, "id" | "nama_lengkap">[];
          isAdmin: boolean;
          isGuru: boolean;
          myGuruId: string | null;
        }>(props)}
      />
    );
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return <Forbidden message={error.message} />;
    throw error;
  }
}
