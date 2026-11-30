"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword } from "better-auth/crypto";
import { randomAvatar } from "../avatars";
import { audit } from "../audit";
import { auth } from "../auth";
import { prisma } from "../db";
import { disposableEmail, emailKey, suspiciousSignupName } from "../email-key";
import { consumePasswordResetToken, setUserPassword } from "../password-reset";
import { clientIp, rateLimit } from "../rate-limit";
import { isStaff } from "../roles";
import { getSettings } from "../settings";

export type AuthState = { error?: string; twoFactor?: boolean; notice?: string };

async function credentialState(userId: string) {
  const account = await prisma.account.findFirst({
    where: { userId, providerId: "credential" },
    select: { id: true, password: true, accountId: true },
  });
  if (!account) return { kind: "missing" as const, account: null };
  if (!account.password || account.password.startsWith("$argon2")) return { kind: "legacy" as const, account };
  return { kind: "modern" as const, account };
}

async function attachPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  const current = await credentialState(userId);
  if (current.account) {
    await prisma.account.update({ where: { id: current.account.id }, data: { password: hash } });
    return;
  }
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

function redirectError(error: unknown) {
  return typeof error === "object" && error !== null && "digest" in error && String((error as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT");
}

function safeNext(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "";
  return value.slice(0, 200);
}

function emailOf(formData: FormData) {
  return String(formData.get("email") ?? "").trim().toLowerCase();
}

export async function signInAction(_state: AuthState, formData: FormData): Promise<AuthState> {
  const headerStore = await headers();
  if (!rateLimit(`signin:${clientIp(headerStore)}`, 8, 60_000).ok) return { error: "rate" };

  const email = emailOf(formData);
  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").trim();

  try {
    if (code) {
      try {
        await auth.api.verifyTOTP({ body: { code, trustDevice: false }, headers: headerStore });
      } catch (error) {
        if (redirectError(error)) throw error;
        await auth.api.verifyBackupCode({ body: { code, trustDevice: false }, headers: headerStore });
      }
      const session = await auth.api.getSession({ headers: headerStore });
      const signedIn = session?.user?.email ? await prisma.user.findUnique({ where: { email: session.user.email } }) : null;
      const next = safeNext(String(formData.get("next") ?? ""));
      if (signedIn && next && (isStaff(signedIn.role) || !next.startsWith("/admin"))) redirect(next);
      redirect(signedIn && isStaff(signedIn.role) ? "/admin" : "/dashboard");
    }
    const result = await auth.api.signInEmail({ body: { email, password }, headers: headerStore });
    if (result && typeof result === "object" && "twoFactorRedirect" in result && result.twoFactorRedirect) {
      return { twoFactor: true };
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.banned || user.disabled) {
      await auth.api.signOut({ headers: headerStore });
      return { error: "credentials" };
    }
    if (!user.discordId) {
      const welcomeClaim = await prisma.rewardClaim.findUnique({
        where: { userId_day: { userId: user.id, day: "welcome" } },
        select: { id: true },
      });
      if (!welcomeClaim) {
        const jar = await cookies();
        jar.set("fx_discord_prompt", "1", {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });
      }
    }
    const next = safeNext(String(formData.get("next") ?? ""));
    if (next && (isStaff(user.role) || !next.startsWith("/admin"))) redirect(next);
    redirect(isStaff(user.role) ? "/admin" : "/dashboard");
  } catch (error) {
    if (redirectError(error)) throw error;
    if (code) return { twoFactor: true, error: "credentials" };
    const user = await prisma.user.findFirst({ where: { OR: [{ email }, { emailKey: emailKey(email) }] }, select: { id: true, banned: true } });
    if (user && !user.banned) {
      const credential = await credentialState(user.id);
      if (credential.kind === "legacy" || credential.kind === "missing") return { error: "legacy" };
    }
    return { error: "credentials" };
  }
}

export async function signUpAction(_state: AuthState, formData: FormData): Promise<AuthState> {
  const headerStore = await headers();
  const ip = clientIp(headerStore);
  if (!rateLimit(`signup:${ip}`, 2, 60 * 60_000).ok || !rateLimit(`signup-day:${ip}`, 3, 24 * 60 * 60_000).ok) return { error: "rate" };
  const settings = await getSettings();
  if (settings.maintenance || !settings.registrationOpen) return { error: "closed" };

  const email = emailOf(formData);
  const password = String(formData.get("password") ?? "");
  const local = email.split("@")[0]?.replace(/[._+-]+/g, " ").trim() ?? "";
  const typedName = String(formData.get("name") ?? "").trim().slice(0, 80);
  const name = typedName || local.slice(0, 80) || "Member";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128 || name.length < 1) {
    return { error: "invalid" };
  }
  if (disposableEmail(email) || (typedName && suspiciousSignupName(typedName, email))) return { error: "invalid" };
  // Dotted Gmail traps like s.te.l.l.a.bawerte@gmail.com are almost always farms
  const rawLocal = email.split("@")[0] ?? "";
  if (email.endsWith("@gmail.com") && (rawLocal.match(/\./g) || []).length >= 3) return { error: "invalid" };
  const key = emailKey(email);
  const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { emailKey: key }] } });
  if (existing) {
    if (existing.banned || existing.disabled) return { error: "invalid" };
    const credential = await credentialState(existing.id);
    if (credential.kind !== "legacy" && credential.kind !== "missing") return { error: "taken" };
    try {
      await attachPassword(existing.id, password);
      if (!existing.emailKey) await prisma.user.update({ where: { id: existing.id }, data: { emailKey: key } });
      await auth.api.signInEmail({ body: { email: existing.email, password }, headers: headerStore });
      const jar = await cookies();
      jar.set("fx_discord_prompt", "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
      redirect("/dashboard");
    } catch (error) {
      if (redirectError(error)) throw error;
      return { error: "saved" };
    }
  }
  if (ip && ip !== "local") {
    const sinceHour = new Date(Date.now() - 60 * 60_000);
    const sinceDay = new Date(Date.now() - 24 * 60 * 60_000);
    const [hourCount, dayCount] = await Promise.all([
      prisma.user.count({ where: { signupIp: ip, createdAt: { gte: sinceHour } } }),
      prisma.user.count({ where: { signupIp: ip, createdAt: { gte: sinceDay } } }),
    ]);
    if (hourCount >= 2 || dayCount >= 3) return { error: "rate" };
  }

  try {
    await auth.api.signUpEmail({ body: { email, password, name }, headers: headerStore });
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { emailKey: key, signupIp: ip === "local" ? "" : ip.slice(0, 64), image: randomAvatar() },
      });
      const { claimReferral } = await import("../referral");
      await claimReferral(user.id);
    }
    const jar = await cookies();
    jar.set("fx_discord_prompt", "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
    redirect("/dashboard");
  } catch (error) {
    if (redirectError(error)) throw error;
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("exist")) return { error: "taken" };
    return { error: "generic" };
  }
}

export async function setupAction(_state: AuthState, formData: FormData): Promise<AuthState> {
  if ((await prisma.user.count()) > 0) redirect("/");
  const email = emailOf(formData);
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128 || name.length < 1 || name.length > 80) {
    return { error: "invalid" };
  }
  try {
    await auth.api.signUpEmail({ body: { email, password, name }, headers: await headers() });
    const user = await prisma.user.update({ where: { email }, data: { role: "owner", image: randomAvatar() } });
    await getSettings();
    await audit(user.id, "setup.owner", user.id);
    redirect("/admin");
  } catch (error) {
    if (redirectError(error)) throw error;
    return { error: "invalid" };
  }
}

export async function completePasswordResetAction(_state: AuthState, formData: FormData): Promise<AuthState> {
  const headerStore = await headers();
  if (!rateLimit(`reset:${clientIp(headerStore)}`, 8, 60_000).ok) return { error: "rate" };
  const token = String(formData.get("token") ?? "").trim();
  const email = emailOf(formData);
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!token || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) return { error: "invalid" };
  if (password !== confirm) return { error: "match" };
  const result = await consumePasswordResetToken(token, email);
  if ("error" in result) return { error: result.error };
  await setUserPassword(result.user.id, password);
  await prisma.verification.delete({ where: { id: result.row.id } });
  await audit(result.user.id, "user.passwordResetSelf", result.user.id);
  return { notice: "reset" };
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
