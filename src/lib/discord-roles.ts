import "server-only";
import type { Guild, GuildMember } from "discord.js";
import { audit } from "./audit";
import { prisma } from "./db";
import { discordClient } from "./discord-presence";
import { LOYALTY_LEVELS, levelFor } from "./loyalty-levels";
import { loyaltyPenceForUsers } from "./loyalty";
import { hasRole } from "./roles";

export const FAMEX_GUILD_ID = "1191795741342048357";

const STAFF_ROLES = ["admin", "owner"] as const;
const ASSIGNED_ROLES = ["helper", "reseller"] as const;

function wantedRoleIds(roles: Map<string, string>, pence: number, boosting: boolean, siteRole: string, banned: boolean, managedBoosterId: string) {
  const wanted = new Set<string>();
  const add = (name: string) => {
    const id = roles.get(name);
    if (id) wanted.add(id);
  };
  add(levelFor(pence).discordName);
  const booster = roles.get("server booster");
  if (booster && booster !== managedBoosterId && boosting) wanted.add(booster);
  if (!banned && (hasRole(siteRole, "admin") || hasRole(siteRole, "owner"))) add("admin");
  if (!banned && hasRole(siteRole, "owner")) add("owner");
  if (!banned && hasRole(siteRole, "helper")) add("helper");
  if (!banned && hasRole(siteRole, "reseller")) add("reseller");
  if (banned) add("untrustworthy");
  return wanted;
}

function namedRoles(guild: Guild) {
  const roles = new Map<string, string>();
  for (const role of guild.roles.cache.values()) {
    roles.set(role.name.toLowerCase().replace(/\s+/g, " ").trim(), role.id);
  }
  return roles;
}

function managedRoleIds(roles: Map<string, string>, managedBoosterId: string) {
  return [...LOYALTY_LEVELS.map((level) => level.discordName), "server booster", "untrustworthy", ...STAFF_ROLES, ...ASSIGNED_ROLES]
    .map((name) => roles.get(name))
    .filter((id): id is string => Boolean(id && id !== managedBoosterId));
}

async function applyMemberRoles(member: GuildMember, roles: Map<string, string>, pence: number, siteRole: string, banned: boolean, userId: string) {
  const managedBoosterId = member.guild.roles.premiumSubscriberRole?.id ?? "";
  const wanted = wantedRoleIds(roles, pence, Boolean(member.premiumSince), siteRole, banned, managedBoosterId);
  for (const roleId of managedRoleIds(roles, managedBoosterId)) {
    const has = member.roles.cache.has(roleId);
    const need = wanted.has(roleId);
    if (has === need) continue;
    const change = need ? member.roles.add(roleId) : member.roles.remove(roleId);
    await change.catch((error: Error) => {
      console.error(`Discord role update failed for ${member.id}:`, error.message);
    });
  }
  await rememberMember(userId, member);
}

async function rememberMember(userId: string, member: GuildMember) {
  const premiumId = member.guild.roles.premiumSubscriberRole?.id ?? "";
  const names = [...member.roles.cache.values()]
    .filter((role) => role.id !== member.guild.id && role.id !== premiumId && role.name !== "@everyone")
    .map((role) => role.name)
    .sort((left, right) => left.localeCompare(right));
  const boosting = Boolean(member.premiumSince);
  const stored = [...new Set(boosting ? ["Server Booster", ...names] : names)].slice(0, 24);
  const untrustworthy = stored.some((name) => name.toLowerCase() === "untrustworthy");
  await prisma.user.update({
    where: { id: userId },
    data: { discordBoosting: boosting, discordRoles: stored.join(", ").slice(0, 400) },
  }).catch(() => undefined);
  if (!untrustworthy) return;
  const suspended = await prisma.user.updateMany({ where: { id: userId, banned: false }, data: { banned: true } });
  if (suspended.count === 1) await audit(null, "user.banned", userId, "Discord role Untrustworthy");
}

export async function syncDiscordRoles(client = discordClient()) {
  if (!client?.isReady()) return;
  const guild = await client.guilds.fetch(FAMEX_GUILD_ID).catch(() => null);
  if (!guild) return;
  await guild.roles.fetch().catch(() => null);
  await guild.members.fetch().catch(() => null);
  const roles = namedRoles(guild);
  const users = await prisma.user.findMany({ where: { discordId: { not: null } }, select: { id: true, discordId: true, role: true, banned: true } });
  const topped = await loyaltyPenceForUsers(users.map((user) => user.id));
  for (const user of users) {
    if (!user.discordId) continue;
    const member = guild.members.cache.get(user.discordId);
    if (!member) continue;
    await applyMemberRoles(member, roles, topped.get(user.id) ?? 0, user.role, user.banned, user.id);
  }
}

export async function syncDiscordRolesForUser(userId: string) {
  const client = discordClient();
  if (!client?.isReady()) return;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, discordId: true, role: true, banned: true } });
  if (!user?.discordId) return;
  const guild = await client.guilds.fetch(FAMEX_GUILD_ID).catch(() => null);
  if (!guild) return;
  await guild.roles.fetch().catch(() => null);
  const member = await guild.members.fetch(user.discordId).catch(() => null);
  if (!member) return;
  const topped = await loyaltyPenceForUsers([user.id]);
  await applyMemberRoles(member, namedRoles(guild), topped.get(user.id) ?? 0, user.role, user.banned, user.id);
}

export async function releaseDiscordMember(userId: string) {
  const client = discordClient();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { discordId: true } });
  if (!client?.isReady() || !user?.discordId) return;
  const guild = await client.guilds.fetch(FAMEX_GUILD_ID).catch(() => null);
  if (!guild) return;
  await guild.roles.fetch().catch(() => null);
  const member = await guild.members.fetch(user.discordId).catch(() => null);
  if (!member) return;
  const managedBoosterId = guild.roles.premiumSubscriberRole?.id ?? "";
  for (const roleId of managedRoleIds(namedRoles(guild), managedBoosterId)) {
    if (!member.roles.cache.has(roleId)) continue;
    await member.roles.remove(roleId).catch((error: Error) => {
      console.error(`Discord role update failed for ${member.id}:`, error.message);
    });
  }
}

export async function discordBoosting(discordId: string | null) {
  if (!discordId) return false;
  const client = discordClient();
  if (!client?.isReady()) return false;
  const guild = client.guilds.cache.get(FAMEX_GUILD_ID) ?? (await client.guilds.fetch(FAMEX_GUILD_ID).catch(() => null));
  if (!guild) return false;
  const member = guild.members.cache.get(discordId) ?? (await guild.members.fetch(discordId).catch(() => null));
  return Boolean(member?.premiumSince);
}

export async function syncDiscordBooster(discordId: string) {
  const user = await prisma.user.findUnique({ where: { discordId }, select: { id: true } });
  if (user) await syncDiscordRolesForUser(user.id);
}
