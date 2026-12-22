import { z } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public errors?: Record<string, string>) {
    super(message);
  }
}

export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const errors = Object.fromEntries(result.error.issues.map(({ path, message }) => [
    path.join(".") || "form", message,
  ]));
  throw new HttpError(422, "Periksa kembali data formulir.", errors);
}

export const text = (max = 255) => z.string().trim().min(1, "Kolom ini wajib diisi.").max(max);
export const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => value === "" || value === undefined ? null : value, schema.nullable());
export const date = z.iso.date().transform(sqlDate);
export const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
  .transform((value) => new Date("1970-01-01T" + (value.length === 5 ? value + ":00" : value) + "Z"));
export const id = z.union([z.string().regex(/^[1-9]\d{0,19}$/), z.number().int().positive().max(Number.MAX_SAFE_INTEGER)])
  .transform(BigInt).refine((value) => value <= 18446744073709551615n);
export const newPassword = z.string().min(6, "Gunakan minimal 6 karakter.")
  .refine((value) => Buffer.byteLength(value) <= 72, "Gunakan maksimal 72 byte.");

export function sqlDate(value: string) {
  return new Date(value + "T00:00:00.000Z");
}

export const dateString = (value: Date) => value.toISOString().slice(0, 10);

export function jakarta(now = new Date()) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(now);
  return { date, time };
}

export function allow(actor: { role: string }, ...roles: string[]) {
  if (!roles.includes(actor.role)) throw new HttpError(403, "Anda tidak memiliki akses.");
}
