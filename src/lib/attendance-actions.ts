import { z } from "zod";
import { getActivity, resolveStudentActivity } from "./attendance-activities";
import type { Actor } from "./auth";
import { getDb } from "./db";
import { allow, dateString, HttpError, id, jakarta, optional, parse, sqlDate, text, time } from "./validation";

const distance = optional(z.coerce.number().min(0).max(99_999_999.99));
const qrCode = optional(text(255));
const activityInput = optional(text(32));

export async function attendanceAction(actor: Actor, segment: string | undefined,
  sub: string | undefined, method: string, input: unknown) {
  const db = getDb();
  const now = jakarta();
  const tanggal = sqlDate(now.date);
  const jam = time.parse(now.time);

  // Presensi siswa hanya dicatat oleh guru atau admin dengan scan QR / input manual NISN
  allow(actor, "admin", "guru");

  if (method === "POST" && !segment && !sub) {
    const data = parse(z.object({
      nis: optional(text()),
      qr_code: qrCode,
      kegiatan: activityInput,
      jarak: distance,
    }), input);
    const code = (data.qr_code ?? data.nis ?? "").trim();
    if (!code) throw new HttpError(422, "QR Code atau NISN siswa wajib diisi.", { qr_code: "QR Code atau NISN wajib diisi." });

    const { studentName, activityLabel } = await db.$transaction(async (tx) => {
      const target = await tx.siswa.findFirst({
        where: { OR: [{ nis: code }, { qr_code: code }] },
        select: { id: true, nis: true, nama_lengkap: true, jenis_kelamin: true },
      });
      if (!target) throw new HttpError(404, "QR atau NISN siswa tidak ditemukan.", { qr_code: "Siswa tidak ditemukan." });
      await tx.$queryRaw`SELECT id FROM siswas WHERE id = ${target.id} FOR UPDATE`;

      const resolved = resolveStudentActivity(data.kegiatan, now.date, now.time, target.jenis_kelamin);
      if (!resolved) {
        throw new HttpError(422, "Di luar jam kegiatan. Pilih kegiatan secara manual.", {
          kegiatan: "Pilih kegiatan secara manual.",
        });
      }
      const meta = getActivity(resolved);
      if (await tx.presensiSiswa.findFirst({ where: { nis: target.nis, tanggal, kegiatan: resolved }, select: { id: true } })) {
        throw new HttpError(409, `${target.nama_lengkap} sudah presensi ${meta.label} hari ini.`);
      }
      const status = meta.hasLate && meta.lateAfter
        ? (now.time <= meta.lateAfter ? "tepat_waktu" : "terlambat")
        : null;
      await tx.presensiSiswa.create({ data: {
        nis: target.nis,
        kegiatan: resolved,
        tanggal,
        jam_masuk: jam,
        status,
        jarak: data.jarak,
      } });
      return { studentName: target.nama_lengkap, activityLabel: meta.label };
    });
    return `Presensi ${activityLabel} — ${studentName} berhasil (${now.time.slice(0, 5)}).`;
  }

  if (method === "DELETE" && segment && !sub) {
    const attendanceId = parse(id, segment);
    const row = await db.presensiSiswa.findUniqueOrThrow({ where: { id: attendanceId } });
    if (actor.role === "guru" && dateString(row.tanggal) !== now.date) {
      throw new HttpError(403, "Hanya presensi hari ini yang dapat dibatalkan.");
    }
    await db.presensiSiswa.delete({ where: { id: attendanceId } });
    return "Presensi siswa dibatalkan.";
  }

  throw new HttpError(404, "Halaman tidak ditemukan.");
}
