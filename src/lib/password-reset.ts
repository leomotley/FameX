import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "./db";

const PREFIX = "password-reset:";
const DAY_MS = 24 * 60 * 60 * 1000;

export function randomPassword() {
  return randomBytes(12).toString("base64url").slice(0, 16);
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function setUserPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  const account = await prisma.account.findFirst({
    where: { userId, providerId: "credential" },
    select: { id: true },
  });
  if (account) {
    await prisma.account.update({ where: { id: account.id }, data: { password: hash } });
  } else {
    await prisma.account.create({
      data: {
        id: randomBytes(16).toString("hex"),
        accountId: userId,
        providerId: "credential",
        userId,
        password: hash,
      },
    });
  }
  await prisma.session.deleteMany({ where: { userId } });
}

export async function createPasswordResetToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const identifier = `${PREFIX}${userId}`;
  await prisma.verification.deleteMany({ where: { identifier } });
  await prisma.verification.create({
    data: {
      id: randomBytes(16).toString("hex"),
      identifier,
      value: tokenHash(token),
      expiresAt: new Date(Date.now() + DAY_MS),
    },
  });
  return token;
}

export async function consumePasswordResetToken(token: string, email: string) {
  const value = tokenHash(token);
  const row = await prisma.verification.findFirst({
    where: { value, expiresAt: { gt: new Date() }, identifier: { startsWith: PREFIX } },
  });
  if (!row) return { error: "link" as const };
  const userId = row.identifier.slice(PREFIX.length);
  if (!userId) return { error: "link" as const };
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, banned: true, role: true },
  });
  if (!user || user.banned) return { error: "link" as const };
  if (user.email.trim().toLowerCase() !== email.trim().toLowerCase()) return { error: "email" as const };
  return { user, row };
}

export function passwordResetUrl(token: string) {
  const base = (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/reset-password?token=${encodeURIComponent(token)}`;
}
