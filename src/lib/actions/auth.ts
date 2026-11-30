"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { randomAvatar } from "../avatars";
import { audit } from "../audit";
import { auth } from "../auth";
import { prisma } from "../db";
import { disposableEmail, emailKey, suspiciousSignupName } from "../email-key";
import { clientIp, rateLimit } from "../rate-limit";
import { isStaff } from "../roles";
import { getSettings } from "../settings";

export type AuthState = { error?: string; twoFactor?: boolean };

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
    const next = safeNext(String(formData.get("next") ?? ""));
    if (next && (isStaff(user.role) || !next.startsWith("/admin"))) redirect(next);
    redirect(isStaff(user.role) ? "/admin" : "/dashboard");
  } catch (error) {
    if (redirectError(error)) throw error;
    return code ? { twoFactor: true, error: "credentials" } : { error: "credentials" };
  }
}

export async function signUpAction(_state: AuthState, formData: FormData): Promise<AuthState> {
  const headerStore = await headers();
  const ip = clientIp(headerStore);
  // Honeypot: bots fill hidden fields; humans never see them
  if (String(formData.get("company_website") ?? "").trim()) return { error: "invalid" };
  if (!rateLimit(`signup:${ip}`, 2, 60 * 60_000).ok || !rateLimit(`signup-day:${ip}`, 3, 24 * 60 * 60_000).ok) return { error: "rate" };
  const settings = await getSettings();
  if (settings.maintenance || !settings.registrationOpen) return { error: "closed" };

  const email = emailOf(formData);
  const password = String(formData.get("password") ?? "");
  const local = email.split("@")[0]?.replace(/[._+-]+/g, " ").trim() ?? "";
  const name = (String(formData.get("name") ?? "").trim() || local).slice(0, 80);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128 || name.length < 1) {
    return { error: "invalid" };
  }
  if (disposableEmail(email) || suspiciousSignupName(name, email)) return { error: "invalid" };
  // Dotted Gmail traps like s.te.l.l.a.bawerte@gmail.com are almost always farms
  const rawLocal = email.split("@")[0] ?? "";
  if (email.endsWith("@gmail.com") && (rawLocal.match(/\./g) || []).length >= 3) return { error: "invalid" };
  const key = emailKey(email);
  const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { emailKey: key }] } });
  if (existing) return { error: "taken" };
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
      const ref = (await cookies()).get("fx_ref")?.value?.toLowerCase();
      if (ref) {
        const referrer = await prisma.user.findUnique({ where: { referralCode: ref } });
        if (referrer && referrer.id !== user.id && !referrer.banned) {
          await prisma.user.update({ where: { id: user.id }, data: { referredById: referrer.id } });
        }
      }
    }
    redirect("/dashboard");
  } catch (error) {
    if (redirectError(error)) throw error;
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("exist")) return { error: "taken" };
    return { error: "invalid" };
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

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
