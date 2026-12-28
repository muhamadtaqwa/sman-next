import { Prisma } from "@/generated/prisma/client";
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

function classSqlCondition(kelas: string) {
  if (!kelas) return Prisma.empty;
  if (kelas === "X" || kelas === "XI" || kelas === "XII") {
    return Prisma.sql`AND s.kelas LIKE ${kelas + " %"}`;
  }
  return Prisma.sql`AND s.kelas = ${kelas}`;
}

function withoutKey<T extends { key: string }>(row: T): Omit<T, "key"> {
  const rest: Partial<T> = { ...row };
  delete rest.key;
  return rest as Omit<T, "key">;
}

function sortByClassAndName(a: { kelas: string | null; nama: string }, b: { kelas: string | null; nama: string }) {
  const kA = a.kelas ?? "";
  const kB = b.kelas ?? "";
  if (kA !== kB) return sortClasses(kA, kB);
  return a.nama.localeCompare(b.nama, "id");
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
  const fromStr = dateString(from);
  const untilStr = dateString(until);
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

  const hari = (until.getTime() - from.getTime()) / 86_400_000;

  // Mode Mingguan & Bulanan: agregasi langsung di SQL GROUP BY (hemat RAM & CPU)
  if (mode !== "harian") {
    const scopeSql = actor.role === "siswa"
      ? Prisma.sql`AND p.nis = ${actor.siswa?.nis ?? ""}`
      : Prisma.empty;
    const genderSql = actor.role !== "siswa" && kegiatan === "keputrian"
      ? Prisma.sql`AND s.jenis_kelamin = 'perempuan'`
      : Prisma.empty;
    const activeSql = actor.role !== "siswa"
      ? Prisma.sql`AND s.status = 'aktif'`
      : Prisma.empty;

    const aggregated = await db.$queryRaw<Array<{
      nis: string;
      total_hadir: bigint | number | string;
      total_terlambat: bigint | number | string;
      terakhir_hadir: Date | string | null;
    }>>`
      SELECT
        p.nis AS nis,
        COUNT(DISTINCT p.tanggal) AS total_hadir,
        COALESCE(SUM(CASE WHEN p.status = 'terlambat' THEN 1 ELSE 0 END), 0) AS total_terlambat,
        MAX(p.tanggal) AS terakhir_hadir
      FROM presensi_siswa p
      INNER JOIN siswas s ON s.nis = p.nis
      WHERE p.tanggal >= ${fromStr}
        AND p.tanggal < ${untilStr}
        AND p.kegiatan = ${kegiatan}
        ${activeSql}
        ${genderSql}
        ${scopeSql}
        ${actor.role !== "siswa" ? classSqlCondition(kelas) : Prisma.empty}
      GROUP BY p.nis
    `;

    const summaryByNis = new Map(
      aggregated.map((row) => [
        row.nis,
        {
          total_hadir: Number(row.total_hadir),
          total_terlambat: Number(row.total_terlambat),
          terakhir_hadir: row.terakhir_hadir
            ? (row.terakhir_hadir instanceof Date ? dateString(row.terakhir_hadir) : String(row.terakhir_hadir).slice(0, 10))
            : null,
        },
      ]),
    );

    return {
      tanggal, mode, bulan, tahun, kegiatan, kelas, kelasList,
      hadir: [],
      tidakHadir: [],
      rekap: people
        .map((item) => {
          const person = withoutKey(item);
          const s = summaryByNis.get(person.nis);
          const hadir = s?.total_hadir ?? 0;
          return {
            ...person,
            total_hadir: hadir,
            total_tidak: Math.max(0, hari - hadir),
            total_terlambat: s?.total_terlambat ?? 0,
            terakhir_hadir: s?.terakhir_hadir ?? null,
          };
        })
        .sort(sortByClassAndName),
    };
  }

  // Mode Harian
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
        orderBy: [{ tanggal: "desc" }, { jam_masuk: "desc" }, { id: "desc" }],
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

  const presentKeys = new Set(records.map((row) => row.key));
  const absent = people
    .filter(({ key }) => !presentKeys.has(key))
    .map(withoutKey)
    .sort(sortByClassAndName);
  return {
    tanggal, mode, bulan, tahun, kegiatan, kelas, kelasList,
    hadir: records.map(withoutKey),
    tidakHadir: absent,
    rekap: [],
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
