import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, stat, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { z } from "zod";
import type { Actor } from "./auth";
import { getDb } from "./db";
import { allow, HttpError, id, optional, parse, text } from "./validation";

function pathFor(name: string) {
  if (!/^[a-zA-Z0-9_-]+\.pdf$/i.test(name)) throw new HttpError(404, "PDF tidak ditemukan.");
  return resolve(process.env.RPP_STORAGE_DIR ?? "data/rpp", name);
}

function removeStored(path: string) {
  const [, name] = /^rpp\/([a-zA-Z0-9_-]+\.pdf)$/i.exec(path) ?? [];
  if (!name) return Promise.resolve();
  return unlink(pathFor(name)).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") console.error("Gagal menghapus PDF lama.", error.code);
  });
}

export async function rppFile(name: string) {
  const path = pathFor(name);
  const row = await getDb().rpp.findFirst({ where: { file: "rpp/" + name }, select: { id: true } });
  if (!row) throw new HttpError(404, "PDF tidak ditemukan.");
  try {
    const info = await stat(/* turbopackIgnore: true */ path);
    if (!info.isFile()) throw new HttpError(404, "PDF tidak ditemukan.");
    const stream = Readable.toWeb(createReadStream(/* turbopackIgnore: true */ path)) as ReadableStream<Uint8Array>;
    return { stream, size: info.size };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new HttpError(404, "PDF tidak ditemukan.");
    throw error;
  }
}

export async function rppAction(actor: Actor, segment: string | undefined, method: string, input: unknown) {
  allow(actor, "admin", "guru");
  const db = getDb();
  const rppId = segment ? parse(id, segment) : null;
  const previous = rppId ? await db.rpp.findUniqueOrThrow({ where: { id: rppId } }) : null;
  if (previous && actor.role !== "admin" && previous.guru_id !== actor.guru?.id) {
    throw new HttpError(403, "Anda tidak memiliki akses ke Modul Ajar ini.");
  }
  if (method === "DELETE" && previous) {
    const deleted = await db.rpp.delete({ where: { id: previous.id, file: previous.file } });
    await removeStored(deleted.file);
    return "Modul Ajar berhasil dihapus.";
  }
  if ((method !== "POST" || previous) && (method !== "PUT" || !previous)) {
    throw new HttpError(404, "Halaman tidak ditemukan.");
  }
  const schema = z.object({
    mata_pelajaran: text(), guru_id: optional(id),
    file: z.instanceof(File).nullish(),
  });
  const { mata_pelajaran, guru_id: requestedGuru, file } = parse(schema, input);
  const guru_id = actor.role === "admin" ? requestedGuru : actor.guru?.id;
  if (!guru_id) throw new HttpError(422, "Pilih guru untuk Modul Ajar.");
  if (!previous && !file) throw new HttpError(422, "Pilih berkas PDF.", { file: "Pilih berkas PDF." });
  if (actor.role === "admin") {
    const guruExists = await db.guru.findUnique({ where: { id: guru_id }, select: { id: true } });
    if (!guruExists) throw new HttpError(422, "Guru tidak ditemukan.", { guru_id: "Guru tidak ditemukan." });
  }
  let storedPath: string | null = null;
  if (file) {
    if (file.size > 10 * 1024 * 1024 || file.type !== "application/pdf"
      || await file.slice(0, 5).text() !== "%PDF-") {
      throw new HttpError(422, "Unggah PDF maksimal 10 MB.", { file: "Unggah PDF maksimal 10 MB." });
    }
    const name = randomUUID() + ".pdf";
    await mkdir(resolve(/* turbopackIgnore: true */ process.env.RPP_STORAGE_DIR ?? "data/rpp"), { recursive: true });
    await writeFile(pathFor(name), Buffer.from(await file.arrayBuffer()), { flag: "wx" });
    storedPath = "rpp/" + name;
  }
  try {
    if (previous) {
      await db.rpp.update({
        where: { id: previous.id, file: previous.file, guru_id: previous.guru_id },
        data: { mata_pelajaran, guru_id, file: storedPath ?? previous.file },
      });
    } else {
      await db.rpp.create({ data: { mata_pelajaran, guru_id, file: storedPath! } });
    }
  } catch (error) {
    if (storedPath) await removeStored(storedPath);
    throw error;
  }
  if (previous && storedPath) await removeStored(previous.file);
  return previous ? "Modul Ajar berhasil diperbarui." : "Modul Ajar berhasil diunggah.";
}

