"use server";

import { revalidatePath } from "next/cache";
import { registerDiscordCommands } from "../discord";
import { prisma } from "../db";
import { requireOwner, requireUser } from "../session";

export type DiscordState = { error?: string; notice?: string; code?: string; linkedName?: string };

export async function discordUnlinkAction(_state: DiscordState): Promise<DiscordState> {
  const user = await requireUser();
  const password = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential", AND: [{ password: { not: null } }, { password: { not: "" } }] },
    select: { id: true },
  });
  if (!password) return { error: "only" };
  const { releaseDiscordMember } = await import("../discord-roles");
  await releaseDiscordMember(user.id).catch(() => undefined);
  await prisma.account.deleteMany({ where: { userId: user.id, providerId: "discord" } });
  await prisma.user.update({ where: { id: user.id }, data: { discordId: null, discordName: "", discordAvatar: "", discordBoosting: false, discordRoles: "" } });
  revalidatePath("/account");
  return { notice: "disconnected" };
}

export async function saveDiscordAction(_state: DiscordState, formData: FormData): Promise<DiscordState> {
  await requireOwner();
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const publicKey = String(formData.get("publicKey") ?? "").trim();
  const token = String(formData.get("token") ?? "").trim();
  if (applicationId && !/^\d{5,32}$/.test(applicationId)) return { error: "invalid" };
  if (publicKey && !/^[0-9a-f]{64}$/i.test(publicKey)) return { error: "invalid" };
  const current = await prisma.setting.findUnique({ where: { id: "default" } });
  await prisma.setting.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      discordApplicationId: applicationId,
      discordPublicKey: publicKey.toLowerCase(),
      discordBotToken: token,
    },
    update: {
      discordApplicationId: applicationId,
      discordPublicKey: publicKey ? publicKey.toLowerCase() : current?.discordPublicKey ?? "",
      ...(token ? { discordBotToken: token } : {}),
    },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/account");
  if (token) {
    const { startDiscordPresence, stopDiscordPresence } = await import("../discord-presence");
    await stopDiscordPresence();
    await startDiscordPresence();
  }
  return { notice: "saved" };
}

export async function registerDiscordAction(_state: DiscordState): Promise<DiscordState> {
  await requireOwner();
  const result = await registerDiscordCommands();
  if (!result.ok) return { error: result.error || "invalid" };
  return { notice: "registered" };
}
