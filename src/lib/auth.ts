import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { compare, hash } from "bcryptjs";
import { getDb } from "./db";
import { HttpError } from "./validation";

const cookieName = "sman_session";
const lifetime = 60 * 60 * 12;
const cleanupInterval = 10 * 60 * 1000;
let lastSessionCleanup = 0;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function currentSessionHash() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return digest(token);
}

async function cleanupExpiredSessions() {
  const nowMs = Date.now();
  if (nowMs - lastSessionCleanup < cleanupInterval) return;
  lastSessionCleanup = nowMs;
  try {
    await getDb().nextSession.deleteMany({ where: { expires_at: { lte: new Date(nowMs) } } });
  } catch {
    lastSessionCleanup = 0;
  }
}

const publicFields = {
  id: true, username: true, role: true,
  gurus: { take: 1, orderBy: { id: "asc" as const } },
  siswas: { take: 1, orderBy: { id: "asc" as const } },
} as const;

export const currentUser = cache(async (touch = false) => {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const db = getDb();
  const token_hash = digest(token);
  const session = await db.nextSession.findUnique({
    where: { token_hash }, include: { user: { select: publicFields } },
  });
  const now = new Date();
  if (!session || session.expires_at <= now) return null;
  if (touch && now.getTime() - session.last_activity.getTime() >= 60_000) {
    await db.nextSession.updateMany({ where: { token_hash }, data: { last_activity: now } });
  }
  const { gurus, siswas, ...user } = session.user;
  return { ...user, guru: gurus[0] ?? null, siswa: siswas[0] ?? null };
});

export async function requireUser() {
  const actor = await currentUser(true);
  if (!actor) redirect("/login");
  return actor;
}

export type Actor = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

const bcryptCost = 10;
const hashCost = (value: string) => Number(/^\$2[aby]\$(\d{2})\$/.exec(value)?.[1] ?? bcryptCost);

export async function login(username: string, password: string, secure: boolean) {
  const db = getDb();
  const user = await db.user.findUnique({ where: { username } });
  const fallbackHash = "$2b$10$Tp27.P/61CQkbcUR9XgJp.D6dcfKDlupHXXbckLlS5MJgRSW1Z/fa";
  const storedHash = (user?.password ?? fallbackHash).replace(/^\$2y\$/, "$2b$");
  const valid = await compare(password, storedHash);
  if (!user || !valid) throw new HttpError(422, "Username atau password salah.", { username: "Username atau password salah." });
  const jar = await cookies();
  const oldToken = jar.get(cookieName)?.value;
  const token = randomBytes(32).toString("hex");
  const now = new Date();
  await Promise.all([
    oldToken ? db.nextSession.deleteMany({ where: { token_hash: digest(oldToken) } }) : Promise.resolve(),
    db.nextSession.create({
      data: {
        token_hash: digest(token),
        user_id: user.id,
        last_activity: now,
        expires_at: new Date(now.getTime() + lifetime * 1000),
      },
    }),
    db.login.create({ data: { user_id: user.id } }),
  ]);
  if (hashCost(storedHash) > bcryptCost) {
    void hash(password, bcryptCost)
      .then((upgraded) => db.user.update({ where: { id: user.id }, data: { password: upgraded } }))
      .catch(() => {});
  }
  void cleanupExpiredSessions();
  jar.set(cookieName, token, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: lifetime });
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await getDb().nextSession.deleteMany({ where: { token_hash: digest(token) } });
  jar.delete(cookieName);
}

export const passwordHash = (password: string) => hash(password, bcryptCost);
