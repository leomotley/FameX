import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { cookies } from "next/headers";
import { prisma } from "./db";

export const REFERRAL_COOKIE = "fx_ref";
const CODE = /^[a-z0-9]{6,16}$/;
const FRESH_MS = 24 * 60 * 60_000;

const pendingCode = new AsyncLocalStorage<string>();

export function referralCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  };
}

export function referralFromCookieHeader(header: string | null) {
  if (!header) return "";
  const match = header.match(/(?:^|;\s*)fx_ref=([^;]+)/);
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]).trim().toLowerCase();
  } catch {
    return "";
  }
}

export function rememberReferral<T>(code: string, run: () => Promise<T>) {
  return pendingCode.run(code, run);
}

async function currentCode(explicit?: string | null) {
  const stored = (explicit || pendingCode.getStore() || "").toLowerCase();
  if (CODE.test(stored)) return stored;
  try {
    const saved = (await cookies()).get(REFERRAL_COOKIE)?.value?.trim().toLowerCase() ?? "";
    return CODE.test(saved) ? saved : "";
  } catch {
    return "";
  }
}

export async function claimReferral(userId: string, explicit?: string | null) {
  const code = await currentCode(explicit);
  if (!code) return;
  const [user, referrer] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, referredById: true, createdAt: true } }),
    prisma.user.findFirst({
      where: { referralCode: { equals: code, mode: "insensitive" } },
      select: { id: true, banned: true, disabled: true },
    }),
  ]);
  if (!user || user.referredById) return;
  if (Date.now() - user.createdAt.getTime() > FRESH_MS) return;
  if (!referrer || referrer.banned || referrer.disabled || referrer.id === user.id) return;
  await prisma.user.updateMany({ where: { id: user.id, referredById: null }, data: { referredById: referrer.id } });
}
