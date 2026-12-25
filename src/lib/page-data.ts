import { getDb } from "./db";
import type { Actor } from "./auth";
import { studentAttendance, todayStudentActivities } from "./attendance";
import { dashboard } from "./dashboard";
import { billing, pageNumber, pagination, recap } from "./finance";
import { allow, jakarta, sqlDate, dateString } from "./validation";

const dateFields = new Set(["tanggal", "tanggal_lahir", "tanggal_mulai_tugas", "tgl_bayar", "tgl_jatuh_tempo", "terakhir_hadir"]);
const timeFields = new Set(["jam_masuk", "jam_pulang", "waktu"]);

export function toClient<T = Record<string, unknown>>(data: unknown): T {
  return JSON.parse(JSON.stringify(data, function (key, value) {
    const original = this[key];
    if (typeof original === "bigint") return original.toString();
    if (original instanceof Date && dateFields.has(key)) return dateString(original);
    if (original instanceof Date && timeFields.has(key)) return original.toISOString().slice(11, 19);
    if (key === "jenis_kelamin" && value === "laki_laki") return "laki-laki";
    return value;
  })) as T;
}

export const pages = [
  "", "login", "siswa", "guru", "pembayaran", "presensi-siswa", "qr",
  "rekap", "rekap/siswa", "rekap/spp", "rekap/buku", "profil", "timeline", "rpp",
] as const;
export type PageName = typeof pages[number];

function sortClasses(a: string, b: string) {
  const rank = (k: string) => (k.startsWith("XII ") ? 3 : k.startsWith("XI ") ? 2 : k.startsWith("X ") ? 1 : 4);
  const diff = rank(a) - rank(b);
  return diff !== 0 ? diff : a.localeCompare(b, "id", { numeric: true });
}

async function students(query: Record<string, string>, recapOnly: boolean) {
  const db = getDb();
  const page = pageNumber(query);
  const search = query.search;
  const kelas = (query.kelas ?? "").trim().slice(0, 32);
  const jk = query.jk ?? "";
  const status = query.status ?? "";

  const conditions: Record<string, unknown>[] = [];
  if (search) {
    conditions.push({
      OR: [
        { nama_lengkap: { contains: search } },
        { nis: { contains: search } },
        ...(recapOnly ? [] : [{ nik: { contains: search } }, { kelas: { contains: search } }]),
      ],
    });
  }
  if (kelas === "X" || kelas === "XI" || kelas === "XII") {
    conditions.push({ kelas: { startsWith: kelas + " " } });
  } else if (kelas) {
    conditions.push({ kelas });
  }
  if (jk === "laki-laki") conditions.push({ jenis_kelamin: "laki_laki" });
  else if (jk === "perempuan") conditions.push({ jenis_kelamin: "perempuan" });
  else if (jk === "kosong") conditions.push({ jenis_kelamin: null });
  if (status === "aktif" || status === "tidak aktif") {
    conditions.push({ status });
  }

  const where = conditions.length ? { AND: conditions } : {};
  const [rows, total, rawClasses] = await Promise.all([
    db.siswa.findMany({
      where, orderBy: { nis: "asc" }, skip: (page - 1) * 20, take: 20,
      include: { user: { select: { id: true, username: true, role: true } } },
    }),
    db.siswa.count({ where }),
    recapOnly
      ? []
      : db.siswa.findMany({
          where: { kelas: { not: null } },
          distinct: ["kelas"],
          select: { kelas: true },
        }),
  ]);
  const kelasList = rawClasses.map((r) => r.kelas ?? "").filter(Boolean).sort(sortClasses);
  return {
    siswas: pagination(rows, total, page, recapOnly ? "/rekap/siswa" : "/siswa", query),
    kelasList,
    filters: { search, kelas, jk, status },
  };
}

export async function loadPage(page: PageName, actor: Actor, query: Record<string, string>) {
  const db = getDb();
  switch (page) {
    case "": return dashboard(actor, query);
    case "siswa": allow(actor, "admin"); return students(query, false);
    case "guru":
      allow(actor, "admin");
      return { gurus: await db.guru.findMany({
        orderBy: { nama_lengkap: "asc" },
        take: 500,
        include: { user: { select: { id: true, username: true, role: true } } },
      }) };
    case "pembayaran": allow(actor, "admin"); return billing(query);
    case "presensi-siswa": return studentAttendance(actor, query);
    case "qr": {
      const [presensiKegiatanHariIni, daftarSiswa] = await Promise.all([
        todayStudentActivities(actor),
        actor.role === "siswa" ? [] : db.siswa.findMany({
          where: { status: "aktif" },
          orderBy: { nama_lengkap: "asc" },
          select: { nis: true, nama_lengkap: true, kelas: true },
          take: 1000,
        }),
      ]);
      const now = jakarta();
      return {
        presensiKegiatanHariIni,
        daftarSiswa,
        serverDate: now.date,
        qrValue: actor.role === "siswa" ? (actor.siswa?.qr_code || actor.siswa?.nis || null) : null,
      };
    }
    case "rekap": allow(actor, "admin"); return recap();
    case "rekap/siswa": allow(actor, "admin"); return students(query, true);
    case "rekap/spp": allow(actor, "admin"); return recap("SPP");
    case "rekap/buku": allow(actor, "admin"); return recap("Buku");
    case "profil": return { user: actor };
    case "timeline": {
      const today = sqlDate(jakarta().date);
      const timeline = await db.timeline.findMany({
        orderBy: [{ tanggal: "asc" }, { waktu: "asc" }],
        take: 500,
      });
      timeline.sort((a, b) => Number(a.tanggal < today) - Number(b.tanggal < today));
      return { timeline };
    }
    case "rpp": {
      allow(actor, "admin", "guru");
      const [rpps, gurus] = await Promise.all([
        db.rpp.findMany({ orderBy: { created_at: "desc" }, take: 500, include: {
          guru: { select: { id: true, nama_lengkap: true } },
        } }),
        actor.role === "admin" ? db.guru.findMany({
          where: { status: "aktif" }, orderBy: { nama_lengkap: "asc" },
          select: { id: true, nama_lengkap: true },
        }) : [],
      ]);
      return { rpps, gurus, isAdmin: actor.role === "admin", isGuru: actor.role === "guru", myGuruId: actor.guru?.id ?? null };
    }
    case "login": return {};
  }
}
