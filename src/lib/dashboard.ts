import { Prisma } from "@/generated/prisma/client";
import type { Actor } from "./auth";
import { getActivity, isActivityCode, isFriday, orderedActivities } from "./attendance-activities";
import { getDb } from "./db";
import { shiftDate, weekStart } from "./attendance";
import { dateString, jakarta, sqlDate } from "./validation";

function classLevel(kelas: string): "X" | "XI" | "XII" | "Lainnya" {
  if (kelas.startsWith("XII ")) return "XII";
  if (kelas.startsWith("XI ")) return "XI";
  if (kelas.startsWith("X ")) return "X";
  return "Lainnya";
}

function sortClasses(a: string, b: string) {
  const rank = (k: string) => (k.startsWith("XII ") ? 3 : k.startsWith("XI ") ? 2 : k.startsWith("X ") ? 1 : 4);
  const diff = rank(a) - rank(b);
  if (diff !== 0) return diff;
  return a.localeCompare(b, "id", { numeric: true });
}

function classSqlCondition(kelasFilter: string) {
  if (!kelasFilter) return Prisma.empty;
  if (kelasFilter === "X" || kelasFilter === "XI" || kelasFilter === "XII") {
    return Prisma.sql`AND s.kelas LIKE ${kelasFilter + " %"}`;
  }
  return Prisma.sql`AND s.kelas = ${kelasFilter}`;
}

export async function dashboard(actor: Actor, query: Record<string, string> = {}) {
  const db = getDb();
  const todayStr = jakarta().date;
  const today = sqlDate(todayStr);
  const monday = weekStart(today);
  const week = { gte: monday, lt: shiftDate(monday, 7) };
  const month = {
    gte: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)),
    lt: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)),
  };
  const jakartaMidnight = new Date(today.getTime() - 7 * 3600_000);
  const admin = actor.role === "admin";
  const staff = admin || actor.role === "guru";
  const selectedKegiatan = isActivityCode(query.kegiatan) ? query.kegiatan : "kehadiran";
  const selectedKelas = (query.kelas ?? "").trim().slice(0, 32);

  const [
    siswaTotalRows,
    siswaSummaryOnlyRows,
    userAktif,
    totalUser,
    loginStatsRows,
    personalStudentRows,
    payments,
    logins,
    todayByActivityRows,
    todayByClassRows,
    weeklyFilteredRows,
  ] = await Promise.all([
    staff ? db.$queryRaw<Array<{ kelas: string; total: bigint | number | string; putra: bigint | number | string; putri: bigint | number | string }>>`
      SELECT COALESCE(kelas, '') AS kelas,
             COUNT(*) AS total,
             COALESCE(SUM(CASE WHEN jenis_kelamin = 'laki_laki' THEN 1 ELSE 0 END), 0) AS putra,
             COALESCE(SUM(CASE WHEN jenis_kelamin = 'perempuan' THEN 1 ELSE 0 END), 0) AS putri
      FROM siswas
      WHERE status = 'aktif'
      GROUP BY COALESCE(kelas, '')
    ` : [],
    staff ? [] : db.$queryRaw<Array<{ total: bigint | number | string; putri: bigint | number | string }>>`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(CASE WHEN jenis_kelamin = 'perempuan' THEN 1 ELSE 0 END), 0) AS putri
      FROM siswas
      WHERE status = 'aktif'
    `,
    staff ? db.nextSession.count({ where: {
      last_activity: { gte: new Date(Date.now() - 300_000) }, expires_at: { gt: new Date() },
    } }) : 0,
    staff ? db.user.count() : 0,
    staff ? db.$queryRaw<Array<{ total: bigint | number | string; today: bigint | number | string }>>`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(CASE WHEN created_at >= ${jakartaMidnight} AND created_at < ${shiftDate(jakartaMidnight, 1)} THEN 1 ELSE 0 END), 0) AS today
      FROM logins
    ` : [],
    actor.siswa ? db.presensiSiswa.findMany({
      where: { nis: actor.siswa.nis, tanggal: month, kegiatan: selectedKegiatan },
      select: { tanggal: true, status: true },
    }) : [],
    admin ? db.pembayaran.findMany({
      take: 10, orderBy: { created_at: "desc" },
      select: { nis: true, jenis: true, created_at: true },
    }) : [],
    staff ? db.login.findMany({ take: 10, orderBy: { created_at: "desc" }, include: {
      user: { select: {
        username: true, role: true,
        gurus: { take: 1, select: { nama_lengkap: true } },
        siswas: { take: 1, select: { nama_lengkap: true } },
      } },
    } }) : [],
    staff ? db.$queryRaw<Array<{ kegiatan: string; hadir: bigint | number | string; terlambat: bigint | number | string }>>`
      SELECT p.kegiatan AS kegiatan,
             COUNT(DISTINCT p.nis) AS hadir,
             COALESCE(SUM(CASE WHEN p.status = 'terlambat' THEN 1 ELSE 0 END), 0) AS terlambat
      FROM presensi_siswa p
      WHERE p.tanggal = ${todayStr}
      GROUP BY p.kegiatan
    ` : [],
    staff ? db.$queryRaw<Array<{ kelas: string; hadir: bigint | number | string; terlambat: bigint | number | string }>>`
      SELECT s.kelas AS kelas,
             COUNT(DISTINCT p.nis) AS hadir,
             COALESCE(SUM(CASE WHEN p.status = 'terlambat' THEN 1 ELSE 0 END), 0) AS terlambat
      FROM presensi_siswa p
      INNER JOIN siswas s ON s.nis = p.nis
      WHERE p.tanggal = ${todayStr}
        AND p.kegiatan = ${selectedKegiatan}
        AND s.status = 'aktif'
        AND s.kelas IS NOT NULL
        AND s.kelas <> ''
      GROUP BY s.kelas
    ` : [],
    db.$queryRaw<Array<{ tanggal: Date | string; hadir: bigint | number | string }>>`
      SELECT p.tanggal AS tanggal, COUNT(DISTINCT p.nis) AS hadir
      FROM presensi_siswa p
      INNER JOIN siswas s ON s.nis = p.nis
      WHERE p.tanggal >= ${dateString(week.gte)}
        AND p.tanggal < ${dateString(week.lt)}
        AND p.kegiatan = ${selectedKegiatan}
        AND s.status = 'aktif'
        ${staff ? classSqlCondition(selectedKelas) : Prisma.empty}
      GROUP BY p.tanggal
    `,
  ]);

  const totalSiswa = staff
    ? siswaTotalRows.reduce((sum, row) => sum + Number(row.total), 0)
    : Number(siswaSummaryOnlyRows[0]?.total ?? 0);
  const siswaPutra = siswaTotalRows.reduce((sum, row) => sum + Number(row.putra), 0);
  const siswaPutri = staff
    ? siswaTotalRows.reduce((sum, row) => sum + Number(row.putri), 0)
    : Number(siswaSummaryOnlyRows[0]?.putri ?? 0);
  const classTotalsRows = siswaTotalRows.filter((row) => row.kelas !== "");
  const kunjunganHariIni = Number(loginStatsRows[0]?.today ?? 0);
  const totalKunjungan = Number(loginStatsRows[0]?.total ?? 0);
  const totalGuru = 0;
  const totalSudahBayar = 0;
  const totalBelumBayar = 0;

  // Hitung rekap 8 kegiatan hari ini (admin & guru)
  const activityCountMap = new Map(
    todayByActivityRows.map((row) => [
      row.kegiatan,
      { hadir: Number(row.hadir), terlambat: Number(row.terlambat) },
    ]),
  );
  const fridayToday = isFriday(todayStr);
  const rekapKegiatanHariIni = staff
    ? orderedActivities().map((item) => {
        const entry = activityCountMap.get(item.code) ?? { hadir: 0, terlambat: 0 };
        const useFemaleDenom = item.code === "keputrian" && siswaPutri > 0;
        const target = useFemaleDenom ? siswaPutri : totalSiswa;
        const persen = target > 0 ? Math.round((entry.hadir / target) * 100) : 0;
        return {
          code: item.code,
          label: item.label,
          start: item.start,
          end: item.end,
          fridayOnly: Boolean(item.fridayOnly),
          activeToday: !item.fridayOnly || fridayToday,
          hasLate: Boolean(item.hasLate),
          hadir: entry.hadir,
          terlambat: entry.terlambat,
          target,
          persen,
        };
      })
    : [];

  // Hitung rekap per kelas hari ini untuk kegiatan terpilih
  const classPresentMap = new Map(
    todayByClassRows.map((row) => [
      row.kelas,
      { hadir: Number(row.hadir), terlambat: Number(row.terlambat) },
    ]),
  );
  const useFemaleClassTarget = selectedKegiatan === "keputrian" && siswaPutri > 0;
  const rekapKelasHariIni = staff
    ? classTotalsRows
        .map((row) => {
          const total = useFemaleClassTarget ? Number(row.putri) : Number(row.total);
          const present = classPresentMap.get(row.kelas) ?? { hadir: 0, terlambat: 0 };
          const persen = total > 0 ? Math.round((present.hadir / total) * 100) : 0;
          return {
            kelas: row.kelas,
            tingkat: classLevel(row.kelas),
            hadir: present.hadir,
            total,
            belum: Math.max(0, total - present.hadir),
            terlambat: present.terlambat,
            persen,
          };
        })
        .sort((a, b) => sortClasses(a.kelas, b.kelas))
    : [];

  const daftarKelas = rekapKelasHariIni.map((row) => row.kelas);
  const filteredTargetTotal = (() => {
    if (!staff || !selectedKelas) {
      return useFemaleClassTarget ? siswaPutri : totalSiswa;
    }
    const matching = rekapKelasHariIni.filter((row) =>
      selectedKelas === "X" || selectedKelas === "XI" || selectedKelas === "XII"
        ? row.tingkat === selectedKelas
        : row.kelas === selectedKelas,
    );
    return matching.reduce((sum, row) => sum + row.total, 0);
  })();

  const weeklyCounts = new Map(
    weeklyFilteredRows.map((row) => [
      row.tanggal instanceof Date ? dateString(row.tanggal) : String(row.tanggal).slice(0, 10),
      Number(row.hadir),
    ]),
  );
  const studentGraph = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(monday, index);
    const hadir = weeklyCounts.get(dateString(date)) ?? 0;
    const hari = date.toLocaleDateString("id-ID", { weekday: "long", timeZone: "UTC" });
    return { hari, hadir, tidak: Math.max(0, filteredTargetTotal - hadir) };
  });

  const kehadiranToday = activityCountMap.get("kehadiran") ?? { hadir: 0, terlambat: 0 };
  const selectedActivityMeta = getActivity(selectedKegiatan);

  const personalPresentMonth = new Set<string>();
  const personalLateMonth = new Set<string>();
  for (const row of personalStudentRows) {
    const key = dateString(row.tanggal);
    personalPresentMonth.add(key);
    if (selectedActivityMeta.hasLate && row.status === "terlambat") {
      personalLateMonth.add(key);
    }
  }

  const names = payments.length ? await db.siswa.findMany({
    where: { nis: { in: payments.map((row) => row.nis) } },
    select: { nis: true, nama_lengkap: true },
  }) : [];
  const nameByNis = new Map(names.map((row) => [row.nis, row.nama_lengkap]));
  const relative = new Intl.RelativeTimeFormat("id", { numeric: "auto" });
  const kegiatan = [
    ...payments.map((row) => ({ teks: (nameByNis.get(row.nis) ?? "Seseorang") + " — " + row.jenis, date: row.created_at })),
    ...logins.map(({ user, created_at }) => ({
      teks: (user.role === "admin" ? "Admin Sekolah" :
        user.gurus[0]?.nama_lengkap ?? user.siswas[0]?.nama_lengkap ?? user.username) + " login",
      date: created_at,
    })),
  ].sort((a, b) => Number(b.date) - Number(a.date)).slice(0, 15);
  const aktivitas = kegiatan.map(({ teks, date }) => {
    const minutes = Math.round((Number(date ?? new Date()) - Date.now()) / 60_000);
    const waktu = Math.abs(minutes) < 60 ? relative.format(minutes, "minute")
      : Math.abs(minutes) < 1440 ? relative.format(Math.round(minutes / 60), "hour")
      : relative.format(Math.round(minutes / 1440), "day");
    return { teks, waktu };
  });

  return {
    serverDate: todayStr,
    stats: {
      totalSiswa,
      siswaPutra,
      siswaPutri,
      totalGuru,
      totalKelas: daftarKelas.length,
      hadirHariIni: kehadiranToday.hadir,
      terlambatHariIni: kehadiranToday.terlambat,
      persenHadirHariIni: totalSiswa > 0 ? Math.round((kehadiranToday.hadir / totalSiswa) * 100) : 0,
      totalBelumBayar,
      totalSudahBayar,
      userAktif,
      totalUser,
      kunjunganHariIni,
      totalKunjungan,
    },
    filter: {
      kegiatan: selectedKegiatan,
      kegiatanLabel: selectedActivityMeta.label,
      kelas: selectedKelas,
      hasLate: Boolean(selectedActivityMeta.hasLate),
    },
    daftarKelas,
    rekapKegiatanHariIni,
    rekapKelasHariIni,
    aktivitas,
    presensiSiswa: [...personalPresentMonth],
    presensiSiswaTerlambat: [...personalLateMonth],
    ringkasanSiswa: {
      hadirBulanIni: personalPresentMonth.size,
      terlambatBulanIni: personalLateMonth.size,
    },
    grafikPresensiSiswaUser: actor.role === "siswa" ? studentGraph : [],
    grafikPresensi: actor.role === "guru" ? studentGraph : [],
    grafikSiswaAdmin: admin ? studentGraph : [],
  };
}
