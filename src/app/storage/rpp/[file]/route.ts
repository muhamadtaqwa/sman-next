import { currentUser } from "@/lib/auth";
import { respondError } from "@/lib/http";
import { rppFile } from "@/lib/rpp";
import { allow, HttpError } from "@/lib/validation";

export async function GET(_: Request, context: { params: Promise<{ file: string }> }) {
  try {
    const actor = await currentUser();
    if (!actor) throw new HttpError(401, "Silakan masuk terlebih dahulu.");
    allow(actor, "admin", "guru");
    const { file } = await context.params;
    const { stream, size } = await rppFile(file);
    return new Response(stream, { headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(size),
      "Content-Disposition": 'inline; filename="' + file + '"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    } });
  } catch (error) {
    return respondError(error);
  }
}
