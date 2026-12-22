import { getDb } from "./db";
import type { Prisma } from "@/generated/prisma/client";
import { HttpError } from "./validation";

const includeDetails = { details: { orderBy: { id: "asc" } } } as const;
type Bill = Prisma.PembayaranGetPayload<{ include: typeof includeDetails }>;

function calculate(bill: Bill) {
  const total_dibayar = bill.details.reduce((sum, item) => sum + item.nominal, 0);
  const sisa = bill.nominal - total_dibayar;
  const status = bill.status_verifikasi === "lunas" ? "lunas" : total_dibayar > 0 ? "dicicil" : "menunggu";
  return { ...bill, total_dibayar, sisa, status };
}

export function pageNumber(query: Record<string, string>) {
  return /^\d{1,6}$/.test(query.page ?? "") ? Math.max(1, Number(query.page)) : 1;
}

export function pagination<T>(data: T[], total: number, current_page: number, path: string, query: Record<string, string>) {
  const per_page = 20;
  const last_page = Math.max(1, Math.ceil(total / per_page));
  const url = (page: number) => path + "?" + new URLSearchParams({ ...query, page: String(page) });
  return {
    data, total, current_page, last_page, per_page,
    from: data.length ? (current_page - 1) * per_page + 1 : null,
    to: data.length ? (current_page - 1) * per_page + data.length : null,
    prev_page_url: current_page > 1 ? url(current_page - 1) : null,
    next_page_url: current_page < last_page ? url(current_page + 1) : null,
  };
}

const compactStudent = { nis: true, nama_lengkap: true, kelas: true } as const;

export async function billing(query: Record<string, string>) {
  const db = getDb();
  const { jenis, nis, status, search } = query;
  const matchingStudents = search ? await db.siswa.findMany({
    where: { nama_lengkap: { contains: search } }, select: { nis: true },
  }) : [];
  const filters: Prisma.PembayaranWhereInput[] = [];
  if (jenis) filters.push({ jenis });
  if (nis) filters.push({ nis });
  if (status === "belum" || status === "menunggu") {
    filters.push({ status_verifikasi: "menunggu", details: { none: {} } });
  }
  if (status === "dicicil") filters.push({ OR: [
    { status_verifikasi: "dicicil" }, { status_verifikasi: { not: "lunas" }, details: { some: {} } },
  ] });
  if (status === "lunas") filters.push({ status_verifikasi: "lunas" });
  if (search) filters.push({ OR: [
    { nama_pembayaran: { contains: search } }, { nis: { contains: search } },
    { nis: { in: matchingStudents.map((row) => row.nis) } },
  ] });
  const where = { AND: filters };
  const page = pageNumber(query);
  const [bills, total, siswas, jenisPembayaran] = await Promise.all([
    db.pembayaran.findMany({
      where, include: includeDetails, orderBy: [{ created_at: "desc" }, { id: "desc" }],
      skip: (page - 1) * 20, take: 20,
    }),
    db.pembayaran.count({ where }),
    db.siswa.findMany({ where: { status: "aktif" }, orderBy: { nis: "asc" }, select: compactStudent }),
    db.jenisPembayaran.findMany({ orderBy: { id: "asc" } }),
  ]);
  const names = new Map(siswas.map((row) => [row.nis, row]));
  const missingNis = [...new Set(bills.map((row) => row.nis))].filter((billNis) => !names.has(billNis));
  if (missingNis.length) {
    const inactiveStudents = await db.siswa.findMany({
      where: { nis: { in: missingNis } }, select: compactStudent,
    });
    for (const row of inactiveStudents) names.set(row.nis, row);
  }
  const rows = bills.map((row) => ({ ...calculate(row), siswa: names.get(row.nis) ?? null }));
  return { pembayaran: pagination(rows, total, page, "/pembayaran", query), siswas, jenisPembayaran,
    filters: { jenis, status, search, nis } };
}

function summarize(bills: ReturnType<typeof calculate>[]) {
  const total_nominal = bills.reduce((sum, row) => sum + row.nominal, 0);
  const nominal_lunas = bills.reduce((sum, row) => sum + row.total_dibayar, 0);
  const total_lunas = bills.filter((row) => row.status === "lunas").length;
  return {
    total_nominal, nominal_lunas, nominal_belum: total_nominal - nominal_lunas,
    total_tagihan: bills.length, total_lunas, total_belum: bills.length - total_lunas,
  };
}

function groupBills(bills: Bill[], key: "nis" | "jenis") {
  const groups = new Map<string, ReturnType<typeof calculate>[]>();
  for (const row of bills) {
    const group = groups.get(row[key]) ?? [];
    group.push(calculate(row));
    groups.set(row[key], group);
  }
  return [...groups];
}

export async function recap(category?: "SPP" | "Buku") {
  const db = getDb();
  if (!category) {
    const aggregated = await db.$queryRaw<Array<{
      jenis: string;
      total_nominal: bigint | number | string;
      nominal_lunas: bigint | number | string;
      total_tagihan: bigint | number | string;
      total_lunas: bigint | number | string;
    }>>`
      SELECT
        p.jenis AS jenis,
        COALESCE(SUM(p.nominal), 0) AS total_nominal,
        COALESCE(SUM(COALESCE(d.paid, 0)), 0) AS nominal_lunas,
        COUNT(*) AS total_tagihan,
        COALESCE(SUM(CASE WHEN p.status_verifikasi = 'lunas' THEN 1 ELSE 0 END), 0) AS total_lunas
      FROM pembayaran p
      LEFT JOIN (
        SELECT pembayaran_id, SUM(nominal) AS paid
        FROM pembayaran_detail
        GROUP BY pembayaran_id
      ) d ON d.pembayaran_id = p.id
      GROUP BY p.jenis
      ORDER BY p.jenis ASC
    `;
    const rekap = aggregated.map((row) => {
      const total_nominal = Number(row.total_nominal);
      const nominal_lunas = Number(row.nominal_lunas);
      const total_tagihan = Number(row.total_tagihan);
      const total_lunas = Number(row.total_lunas);
      return {
        jenis: row.jenis,
        total_nominal,
        nominal_lunas,
        nominal_belum: total_nominal - nominal_lunas,
        total_tagihan,
        total_lunas,
        total_belum: total_tagihan - total_lunas,
      };
    });
    return {
      rekap,
      totalSemua: rekap.reduce((sum, row) => sum + row.total_nominal, 0),
      totalLunas: rekap.reduce((sum, row) => sum + row.nominal_lunas, 0),
      totalBelum: rekap.reduce((sum, row) => sum + row.nominal_belum, 0),
    };
  }
  const bills = await db.pembayaran.findMany({
    where: { jenis: category },
    select: {
      id: true, nis: true, jenis: true, nama_pembayaran: true, nominal: true, status_verifikasi: true,
      details: { select: { nominal: true } },
    },
    orderBy: { id: "asc" },
  });
  const grouped = new Map<string, Array<{
    id: bigint; nama_pembayaran: string; nominal: number; total_dibayar: number; status: "lunas" | "dicicil" | "menunggu";
  }>>();
  for (const bill of bills) {
    const total_dibayar = bill.details.reduce((sum, item) => sum + item.nominal, 0);
    const status = bill.status_verifikasi === "lunas" ? "lunas" : total_dibayar > 0 ? "dicicil" : "menunggu";
    const group = grouped.get(bill.nis) ?? [];
    group.push({ id: bill.id, nama_pembayaran: bill.nama_pembayaran, nominal: bill.nominal, total_dibayar, status });
    grouped.set(bill.nis, group);
  }
  const groups = [...grouped];
  const students = groups.length ? await db.siswa.findMany({
    where: { nis: { in: groups.map(([nis]) => nis) } }, select: compactStudent,
  }) : [];
  const names = new Map(students.map((row) => [row.nis, row.nama_lengkap]));
  const rekap = groups.map(([key, rows]) => {
    const total_nominal = rows.reduce((sum, row) => sum + row.nominal, 0);
    const nominal_lunas = rows.reduce((sum, row) => sum + row.total_dibayar, 0);
    const total_lunas = rows.filter((row) => row.status === "lunas").length;
    return {
      total_nominal, nominal_lunas, nominal_belum: total_nominal - nominal_lunas,
      total_tagihan: rows.length, total_lunas, total_belum: rows.length - total_lunas,
      nis: key, nama: names.get(key) ?? "-",
      [category === "SPP" ? "per_spp" : "per_buku"]: rows.map(({ id, nama_pembayaran, nominal, status }) =>
        ({ id, nama_pembayaran, nominal, status })),
    };
  });
  rekap.sort((left, right) => left.nis.localeCompare(right.nis));
  return {
    rekap, totalSemua: rekap.reduce((sum, row) => sum + row.total_nominal, 0),
    totalLunas: rekap.reduce((sum, row) => sum + row.nominal_lunas, 0),
    totalBelum: rekap.reduce((sum, row) => sum + row.nominal_belum, 0),
  };
}

export async function studentRecap(nis: string) {
  const db = getDb();
  const [siswa, bills] = await Promise.all([
    db.siswa.findUnique({ where: { nis }, select: compactStudent }),
    db.pembayaran.findMany({ where: { nis }, include: includeDetails }),
  ]);
  if (!siswa) throw new HttpError(404, "Siswa tidak ditemukan.");
  return { siswa, rekap: groupBills(bills, "jenis").map(([jenis, rows]) => ({ jenis, ...summarize(rows) })) };
}
