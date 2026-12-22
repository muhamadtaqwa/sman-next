import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";

const cache = globalThis as typeof globalThis & { smanDb?: PrismaClient };

export function getDb() {
  if (cache.smanDb) return cache.smanDb;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL belum diatur.");
  const url = new URL(databaseUrl);
  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: 8,
    timezone: "+00:00",
  });
  cache.smanDb = new PrismaClient({ adapter });
  return cache.smanDb;
}
