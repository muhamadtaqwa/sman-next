import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attendanceAction } from "@/lib/attendance-actions";
import { currentUser, login, logout } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { financeAction } from "@/lib/finance-actions";
import { respondError } from "@/lib/http";
import { peopleAction } from "@/lib/people-actions";
import { rppAction } from "@/lib/rpp";
import { allow, date, HttpError, id, optional, parse, text, time } from "@/lib/validation";

type Context = { params: Promise<{ path: string[] }> };
const agenda = z.object({ tanggal: date, waktu: optional(time), acara: text(), tempat: optional(text()) });

async function inputFor(request: NextRequest) {
  if (request.method === "DELETE") return {};
  try {
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
      return Object.fromEntries(await request.formData());
    }
    return await request.json();
  } catch {
    throw new HttpError(400, "Data permintaan tidak valid.");
  }
}

async function handler(request: NextRequest, context: Context) {
  try {
    const host = request.headers.get("host");
    const origin = process.env.APP_ORIGIN
      ? new URL(process.env.APP_ORIGIN).origin
      : host ? new URL(request.nextUrl.protocol + "//" + host).origin : request.nextUrl.origin;
    if (request.headers.get("origin") !== origin || request.headers.get("x-sman13-action") !== "1") {
      throw new HttpError(403, "Asal permintaan tidak diizinkan.");
    }
    const [resource, segment, sub, ...rest] = (await context.params).path;
    const method = request.method;
    if (rest.length) throw new HttpError(404, "Halaman tidak ditemukan.");

    if (resource === "login" && !segment && method === "POST") {
      const { username, password } = parse(z.object({ username: text(), password: z.string().min(1).max(256) }), await inputFor(request));
      await login(username, password, new URL(origin).protocol === "https:");
      return NextResponse.json({ redirect: "/" });
    }

    const actor = await currentUser(true);
    if (resource === "logout" && !segment && method === "POST") {
      await logout();
      return NextResponse.json({ redirect: "/login" });
    }
    if (!actor) throw new HttpError(401, "Silakan masuk terlebih dahulu.");
    const input = await inputFor(request);
    let message: string | undefined;
    if (["guru", "siswa", "profil"].includes(resource) && !sub) {
      message = await peopleAction(actor, resource, segment, method, input);
    } else if (["pembayaran", "jenis-pembayaran"].includes(resource)) {
      message = await financeAction(actor, resource, segment, sub, method, input);
    } else if (resource === "presensi-siswa") {
      message = await attendanceAction(actor, segment, sub, method, input);
    } else if (resource === "rpp" && !sub) {
      message = await rppAction(actor, segment, method, input);
    } else if (resource === "timeline" && !sub) {
      allow(actor, "admin");
      const timeline = getDb().timeline;
      if (method === "POST" && !segment) {
        await timeline.create({ data: parse(agenda, input) });
        message = "Acara ditambahkan.";
      } else if (method === "PUT" && segment) {
        await timeline.update({ where: { id: parse(id, segment) }, data: parse(agenda, input) });
        message = "Acara diperbarui.";
      } else if (method === "DELETE" && segment) {
        await timeline.delete({ where: { id: parse(id, segment) } });
        message = "Acara dihapus.";
      }
    }
    if (!message) throw new HttpError(404, "Halaman tidak ditemukan.");
    return NextResponse.json({ message });
  } catch (error) {
    return respondError(error);
  }
}

export { handler as POST, handler as PUT, handler as DELETE };

