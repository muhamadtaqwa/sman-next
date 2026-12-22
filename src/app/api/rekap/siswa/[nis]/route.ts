import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { studentRecap } from "@/lib/finance";
import { respondError } from "@/lib/http";
import { toClient } from "@/lib/page-data";
import { HttpError } from "@/lib/validation";

export async function GET(_: Request, context: { params: Promise<{ nis: string }> }) {
  try {
    const actor = await currentUser();
    const { nis } = await context.params;
    if (!actor) throw new HttpError(401, "Silakan masuk terlebih dahulu.");
    if (actor.role !== "admin" && (actor.role !== "siswa" || actor.siswa?.nis !== nis)) {
      throw new HttpError(403, "Anda tidak memiliki akses.");
    }
    return NextResponse.json(toClient(await studentRecap(nis)));
  } catch (error) {
    return respondError(error);
  }
}
