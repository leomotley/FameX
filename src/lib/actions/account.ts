"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import QRCode from "qrcode";
import { auth } from "../auth";
import { prisma } from "../db";
import { isAvatar } from "../avatars";
import { isStaff } from "../roles";
import { getRealUser, requireUser } from "../session";

export type AccountState = { error?: string; notice?: string; apiKey?: string; totpUri?: string; backupCodes?: string[] };

export async function chooseAvatarAction(src: string) {
  const user = await requireUser();
  if (!isAvatar(src)) return;
  await prisma.user.update({ where: { id: user.id }, data: { image: src } });
  revalidatePath("/", "layout");
}

export async function changePasswordAction(_state: AccountState, formData: FormData): Promise<AccountState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("password") ?? "");
  if (next.length < 8 || next.length > 128) return { error: "invalid" };
  const credential = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
    select: { password: true },
  });
  try {
    if (credential?.password) {
      await auth.api.changePassword({
        body: { currentPassword: current, newPassword: next, revokeOtherSessions: true },
        headers: await headers(),
      });
    } else {
      await auth.api.setPassword({ body: { newPassword: next }, headers: await headers() });
    }
  } catch {
    return { error: "credentials" };
  }
  revalidatePath("/account");
  return { notice: "password" };
}

export async function createApiKeyAction(_state: AccountState): Promise<AccountState> {
  const user = await requireUser();
  const raw = `fx_${randomBytes(24).toString("base64url")}`;
  const hash = createHash("sha256").update(raw).digest("hex");
  await prisma.apiKey.deleteMany({ where: { userId: user.id } });
  await prisma.apiKey.create({
    data: { userId: user.id, hash, prefix: raw.slice(0, 10) },
  });
  revalidatePath("/account");
  return { apiKey: raw };
}

export async function enableTwoFactorAction(_state: AccountState, formData: FormData): Promise<AccountState> {
  const awaitUser = await requireUser();
  void awaitUser;
  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").trim();
  const headerStore = await headers();
  try {
    if (code) {
      await auth.api.verifyTOTP({ body: { code }, headers: headerStore });
      revalidatePath("/account");
      return { notice: "enabled" };
    }
    const data = await auth.api.enableTwoFactor({ body: { password, method: "totp", issuer: "FameX" }, headers: headerStore });
    if (!data || data.method !== "totp") return { error: "generic" };
    const qr = await QRCode.toDataURL(data.totpURI, { margin: 1, width: 240 });
    revalidatePath("/account");
    return { totpUri: qr, backupCodes: data.backupCodes };
  } catch {
    return { error: "credentials" };
  }
}

export async function disableTwoFactorAction(_state: AccountState, formData: FormData): Promise<AccountState> {
  const user = await requireUser();
  const real = await getRealUser();
  if (real && real.id === user.id && isStaff(real.role)) return { error: "generic" };
  try {
    await auth.api.disableTwoFactor({
      body: { password: String(formData.get("password") ?? "") },
      headers: await headers(),
    });
  } catch {
    return { error: "credentials" };
  }
  revalidatePath("/account");
  return { notice: "disabled" };
}
