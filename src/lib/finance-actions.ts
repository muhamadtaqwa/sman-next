import { z } from "zod";
import { getDb } from "./db";
import type { Actor } from "./auth";
import { allow, date, HttpError, id, jakarta, optional, parse, sqlDate, text } from "./validation";

const amount = z.coerce.number().int().min(1).max(2147483647);
const due = optional(date);
const fields = { nama_pembayaran: text(), nominal: amount, tgl_jatuh_tempo: due };

export async function financeAction(
  actor: Actor, resource: string, segment: string | undefined, sub: string | undefined,
  method: string, input: unknown,
) {
  allow(actor, "admin");
  const db = getDb();
  if (resource === "jenis-pembayaran") {
    if (!segment && method === "POST") {
      await db.jenisPembayaran.create({ data: parse(z.object({ nama: text(100) }), input) });
      return "Kategori ditambahkan.";
    }
    if (segment && method === "DELETE" && !sub) {
      await db.jenisPembayaran.delete({ where: { id: parse(id, segment) } });
      return "Kategori dihapus.";
    }
  } else if (segment === "generate" && !sub && method === "POST") {
    const { jenis, nominal, tgl_jatuh_tempo, semester, tahun, kecualikan, nama_pembayaran } = parse(z.object({
      jenis: text(), nominal: amount, tgl_jatuh_tempo: due, semester: optional(text(50)),
      tahun: optional(text(50)), kecualikan: optional(text(10_000)), nama_pembayaran: optional(text()),
    }), input);
    const excluded = (kecualikan ?? "").split(",").map((nis) => nis.trim()).filter(Boolean);
    const name = jenis === "SPP" ? [semester, tahun].filter(Boolean).join(" ") : nama_pembayaran ?? jenis;
    if (!name) throw new HttpError(422, "Isi semester dan tahun untuk tagihan SPP.");
    const count = await db.$transaction(async (tx) => {
      await tx.jenisPembayaran.findUniqueOrThrow({ where: { nama: jenis } });
      const students = await tx.siswa.findMany({
        where: { status: "aktif", nis: { notIn: excluded } }, select: { nis: true },
      });
      const { count } = await tx.pembayaran.createMany({ data: students.map(({ nis }) => ({
        nis, jenis, nama_pembayaran: name, nominal, tgl_jatuh_tempo,
      })) });
      return count;
    });
    return count + " tagihan berhasil dibuat.";
  } else if (!segment && method === "POST") {
    const data = parse(z.object({ ...fields, jenis: text(), nis: text() }), input);
    await db.$transaction(async (tx) => {
      await tx.siswa.findUniqueOrThrow({ where: { nis: data.nis } });
      await tx.jenisPembayaran.findUniqueOrThrow({ where: { nama: data.jenis } });
      await tx.pembayaran.create({ data });
    });
    return "Tagihan berhasil dibuat.";
  } else if (segment) {
    const paymentId = parse(id, segment);
    if (!sub && method === "DELETE") {
      await db.pembayaran.delete({ where: { id: paymentId } });
      return "Tagihan dihapus.";
    }
    if ((!sub && method === "PUT") || (sub === "cicilan" && method === "POST")) {
      const edit = method === "PUT" ? parse(z.object(fields), input) : null;
      const installment = edit ? null : parse(z.object({ nominal: amount }), input);
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM pembayaran WHERE id = ${paymentId} FOR UPDATE`;
        const payment = await tx.pembayaran.findUniqueOrThrow({
          where: { id: paymentId }, include: { details: { select: { nominal: true } } },
        });
        let paid = payment.details.reduce((sum, row) => sum + row.nominal, 0);
        const total = edit?.nominal ?? payment.nominal;
        if (installment) {
          if (payment.status_verifikasi === "lunas" || installment.nominal > total - paid) {
            throw new HttpError(422, "Cicilan melebihi sisa tagihan.", { nominal: "Cicilan melebihi sisa tagihan." });
          }
          await tx.pembayaranDetail.create({ data: {
            pembayaran_id: paymentId, nominal: installment.nominal, tgl_bayar: sqlDate(jakarta().date),
          } });
          paid += installment.nominal;
        }
        if (edit && total < paid) throw new HttpError(422, "Nominal lebih kecil dari jumlah yang sudah dibayar.");
        await tx.pembayaran.update({ where: { id: paymentId }, data: {
          ...edit, status_verifikasi: paid >= total ? "lunas" : paid > 0 ? "dicicil" : "menunggu",
        } });
      });
      return edit ? "Tagihan diperbarui." : "Cicilan berhasil dicatat.";
    }
  }
  throw new HttpError(404, "Halaman tidak ditemukan.");
}
