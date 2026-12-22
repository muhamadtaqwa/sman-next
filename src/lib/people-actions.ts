import { z } from "zod";
import { getDb } from "./db";
import { currentSessionHash, passwordHash, type Actor } from "./auth";
import { allow, date, HttpError, id, newPassword, optional, parse, text } from "./validation";

const personal = {
  nama_lengkap: text(), nik: optional(text()), tempat_lahir: optional(text()),
  tanggal_lahir: optional(date), alamat: optional(text(5000)), nomor_hp: optional(text()),
  jenis_kelamin: optional(z.enum(["laki-laki", "perempuan"]).transform(
    (value) => value === "laki-laki" ? "laki_laki" as const : value,
  )),
};
const teaching = { ...personal, pendidikan_terakhir: optional(text()) };
const student = {
  ...personal, desa: optional(text()), kecamatan: optional(text()), kabupaten: optional(text()),
  provinsi: optional(text()), program_studi: optional(text()), angkatan: optional(text()),
  nama_ayah: optional(text()), nik_ayah: optional(text()), pekerjaan_ayah: optional(text()),
  nama_ibu: optional(text()), nik_ibu: optional(text()), pekerjaan_ibu: optional(text()),
  no_hp_orang_tua: optional(text()),
};
const status = z.enum(["aktif", "tidak aktif"]).nullish().transform((value) => value ?? "aktif");
const teacherFields = {
  ...teaching, status, status_kepegawaian: optional(z.enum(["PNS", "PPPK", "Honorer"])),
  tanggal_mulai_tugas: optional(date),
};
const studentFields = {
  ...student, status, kelas: optional(text()),
  tahun_masuk: optional(z.coerce.number().int().min(1901).max(2155)),
};

export async function peopleAction(
  actor: Actor, resource: string, segment: string | undefined, method: string, input: unknown,
) {
  const db = getDb();
  if (resource === "profil") {
    if (method === "POST" && segment === "ganti-password") {
      allow(actor, "admin");
      const data = parse(z.object({ username: text(), password_baru: newPassword }), input);
      const password = await passwordHash(data.password_baru);
      const keepHash = await currentSessionHash();
      await db.$transaction(async (tx) => {
        const user = await tx.user.update({ where: { username: data.username }, data: { password } });
        await tx.nextSession.deleteMany({ where: {
          user_id: user.id,
          ...(keepHash && user.id === actor.id ? { NOT: { token_hash: keepHash } } : {}),
        } });
      });
      return "Password berhasil diubah.";
    }
    if (method !== "PUT" || segment) throw new HttpError(404, "Halaman tidak ditemukan.");
    const { password } = parse(z.object({ password: optional(newPassword) }), input);
    const hash = password ? await passwordHash(password) : null;
    const keepHash = hash ? await currentSessionHash() : null;
    await db.$transaction(async (tx) => {
      if (actor.role === "guru" && actor.guru) {
        const data = parse(z.object(teaching), input);
        await tx.guru.update({ where: { id: actor.guru.id }, data });
      }
      if (actor.role === "siswa" && actor.siswa) {
        const data = parse(z.object(student), input);
        await tx.siswa.update({ where: { id: actor.siswa.id }, data });
      }
      if (hash) {
        await tx.user.update({ where: { id: actor.id }, data: { password: hash } });
        await tx.nextSession.deleteMany({ where: {
          user_id: actor.id,
          ...(keepHash ? { NOT: { token_hash: keepHash } } : {}),
        } });
      }
    });
    return "Profil berhasil diperbarui.";
  }

  allow(actor, "admin");
  const personId = segment ? parse(id, segment) : undefined;
  if (method === "POST" && !personId) {
    if (resource === "guru") {
      const { username, password, ...data } = parse(z.object({
        ...teacherFields, username: text(), password: newPassword,
      }), input);
      await db.user.create({ data: {
        username, password: await passwordHash(password), role: "guru", gurus: { create: data },
      } });
      return "Guru berhasil ditambahkan.";
    }
    const { nis, password, ...data } = parse(z.object({
      ...studentFields, nis: text(), password: newPassword, jenis_kelamin: personal.jenis_kelamin.refine(Boolean),
    }), input);
    await db.user.create({ data: {
      username: nis, password: await passwordHash(password), role: "siswa", siswas: { create: { ...data, nis } },
    } });
    return "Siswa berhasil ditambahkan.";
  }

  if (personId && method === "PUT") {
    if (resource === "guru") {
      await db.guru.update({ where: { id: personId }, data: parse(z.object(teacherFields), input) });
    } else {
      await db.siswa.update({ where: { id: personId }, data: parse(z.object(studentFields), input) });
    }
    return "Data berhasil diperbarui.";
  }
  if (personId && method === "DELETE") {
    await db.$transaction(async (tx) => {
      if (resource === "guru") {
        const guru = await tx.guru.findUniqueOrThrow({ where: { id: personId }, select: { user_id: true } });
        await tx.user.delete({ where: { id: guru.user_id } });
      } else {
        const siswa = await tx.siswa.findUniqueOrThrow({ where: { id: personId }, select: { nis: true, user_id: true } });
        await tx.presensiSiswa.deleteMany({ where: { nis: siswa.nis } });
        await tx.pembayaran.deleteMany({ where: { nis: siswa.nis } });
        await tx.user.delete({ where: { id: siswa.user_id } });
      }
    });
    return "Data berhasil dihapus.";
  }
  throw new HttpError(404, "Halaman tidak ditemukan.");
}
