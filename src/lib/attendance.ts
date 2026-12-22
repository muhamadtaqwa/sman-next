import { getDb } from "./db";
import { isActivityCode } from "./attendance-activities";
import type { Actor } from "./auth";
import { dateString, jakarta, sqlDate } from "./validation";

export const shiftDate = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000);

export function weekStart(today: Date) {
  return shiftDate(today, -((today.getUTCDay() + 6) % 7));
}

function sortClasses(a: string, b: string) {
  const rank = (k: string) => (k.startsWith("XII ") ? 3 : k.startsWith("XI ") ? 2 : k.startsWith("X ") ? 1 : 4);
  const diff = rank(a) - rank(b);
  if (diff !== 0) return diff;
  return a.localeCompare(b, "id", { numeric: true });
}

export async function studentAttendance(actor: Actor, query: Record<string, string>) {
  const db = getDb();
  const today = sqlDate(jakarta().date);
  const currentYear = today.getUTCFullYear();
  const mode = ["harian", "mingguan", "bulanan"].includes(query.mode) ? query.mode : "harian";
  const requestedDate = /^\d{4}-\d{2}-\d{2}$/.test(query.tanggal ?? "") ? sqlDate(query.tanggal) : today;
  const selected = Number.isNaN(requestedDate.getTime()) ? today : requestedDate;
  const tanggal = dateString(selected);
  const bulan = Number(query.bulan) >= 1 && Number(query.bulan) <= 12 && Number.isInteger(Number(query.bulan))
    ? Number(query.bulan) : today.getUTCMonth() + 1;
  const tahun = /^20\d{2}$/.test(query.tahun ?? "") ? Number(query.tahun) : currentYear;
  const from = mode === "mingguan" ? weekStart(today)
    : mode === "bulanan" ? new Date(Date.UTC(tahun, bulan - 1, 1)) : selected;
  const until = mode === "bulanan" ? new Date(Date.UTC(tahun, bulan, 1))
    : shiftDate(from, mode === "mingguan" ? 7 : 1);
  const dates = { gte: from, lt: until };
  const kegiatan = isActivityCode(query.kegiatan) ? query.kegiatan : "kehadiran";
  const kelas = actor.role === "siswa" ? "" : (query.kelas ?? "").trim().slice(0, 32);

  const classFilter = kelas === "X" || kelas === "XI" || kelas === "XII"
    ? { kelas: { startsWith: kelas + " " } }
    : kelas
      ? { kelas }
      : {};

  const studentScope = actor.role === "siswa" ? { nis: actor.siswa?.nis ?? "" } : {};
  const studentPeopleWhere = actor.role === "siswa"
    ? studentScope
    : {
        status: "aktif",
        ...(kegiatan === "keputrian" ? { jenis_kelamin: "perempuan" as const } : {}),
        ...classFilter,
      };

  const [people, rawClasses] = await Promise.all([
    db.siswa.findMany({
      where: studentPeopleWhere,
      orderBy: { nama_lengkap: "asc" },
      select: { nis: true, nama_lengkap: true, kelas: true },
    }).then((rows) => rows.map(({ nis, nama_lengkap, kelas: k }) => ({ key: nis, nis, nama: nama_lengkap, kelas: k }))),
    actor.role === "siswa"
      ? []
      : db.siswa.findMany({
          where: { status: "aktif", kelas: { not: null } },
          distinct: ["kelas"],
          select: { kelas: true },
        }),
  ]);

  const kelasList = rawClasses
    .map((r) => r.kelas ?? "")
    .filter(Boolean)
    .sort(sortClasses);

  // Bila filter kelas aktif, batasi presensi ke NIS siswa di kelas tersebut
  const nisInPeople = actor.role !== "siswa" && kelas
    ? people.map((p) => p.nis)
    : null;

  const records = nisInPeople && nisInPeople.length === 0
    ? []
    : await db.presensiSiswa.findMany({
        where: {
          tanggal: dates,
          kegiatan,
          ...studentScope,
          ...(nisInPeople ? { nis: { in: nisInPeople } } : {}),
        },
        orderBy: [{ tanggal: "asc" }, { jam_masuk: "asc" }],
      }).then(async (rows) => {
        const uniqueNis = [...new Set(rows.map((row) => row.nis))];
        const names = uniqueNis.length ? await db.siswa.findMany({
          where: { nis: { in: uniqueNis } },
          select: { nis: true, nama_lengkap: true, kelas: true },
        }) : [];
        const byNis = new Map(names.map((row) => [row.nis, row]));
        return rows.map((row) => {
          const student = byNis.get(row.nis);
          return { ...row, key: row.nis, nama: student?.nama_lengkap ?? "-", kelas: student?.kelas ?? null };
        });
      });

  const byPerson = new Map<string, typeof records[number][]>();
  for (const row of records) {
    const items = byPerson.get(row.key) ?? [];
    items.push(row);
    byPerson.set(row.key, items);
  }
  const hari = (until.getTime() - from.getTime()) / 86_400_000;
  const absent = people.filter(({ key }) => !byPerson.has(key)).map(({ key, ...row }) => row);
  return {
    tanggal, mode, bulan, tahun, kegiatan, kelas, kelasList,
    hadir: mode === "harian" ? records.map(({ key, ...row }) => row) : [],
    tidakHadir: mode === "harian" ? absent : [],
    rekap: mode === "harian" ? [] : people.map(({ key, ...person }) => {
      const items = byPerson.get(key) ?? [];
      const hadir = new Set(items.map((row) => dateString(row.tanggal))).size;
      return {
        ...person, total_hadir: hadir, total_tidak: Math.max(0, hari - hadir),
        total_terlambat: items.filter((row) => row.status === "terlambat").length,
        terakhir_hadir: items.at(-1)?.tanggal ?? null,
      };
    }),
  };
}

export async function todayStudentActivities(actor: Actor) {
  if (actor.role !== "siswa" || !actor.siswa) return [];
  const tanggal = sqlDate(jakarta().date);
  return getDb().presensiSiswa.findMany({
    where: { nis: actor.siswa.nis, tanggal },
    orderBy: { jam_masuk: "asc" },
  });
}
