import { cache } from "react";
import { headers } from "next/headers";
import { prisma } from "./db";
import { formatPence } from "./format";
import { clientIp } from "./rate-limit";
import { hasDiscordRole, scaledReward, staffBenefitTitle } from "./loyalty-levels";
import { hasRole } from "./roles";
import { getSettings } from "./settings";

const DEFAULT_LADDER = [2, 3, 4, 5, 8, 10, 25];

export function londonDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(date);
}

function addDays(day: string, delta: number) {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + delta));
  return next.toISOString().slice(0, 10);
}

export function rewardLadder(value: string) {
  const amounts = value.split(",").map((part) => Number(part.trim()));
  if (amounts.length !== 7 || amounts.some((amount) => !Number.isInteger(amount) || amount < 0 || amount > 100_000)) return DEFAULT_LADDER;
  return amounts;
}

function dayAmount(ladder: number[], streak: number) {
  return ladder[(streak - 1) % ladder.length] ?? ladder[0];
}

async function requestIp() {
  try {
    const ip = clientIp(await headers());
    return ip && ip !== "local" ? ip.slice(0, 64) : "";
  } catch {
    return "";
  }
}

async function rewardAlreadyUsedOnNetwork(userId: string, ip: string, day: string) {
  if (!ip) return false;
  const [bySignup, byClaim] = await Promise.all([
    prisma.user.findFirst({ where: { signupIp: ip, id: { not: userId }, rewardClaims: { some: { day } } }, select: { id: true } }),
    prisma.rewardClaim.findFirst({ where: { day, ip, userId: { not: userId } }, select: { id: true } }),
  ]);
  return Boolean(bySignup || byClaim);
}

const welcomed = new Set<string>();

export async function ensureWelcome(userId: string) {
  if (welcomed.has(userId)) return { granted: false as const, amountPence: 0 };
  const settings = await getSettings();
  if (!settings.rewardsEnabled || settings.rewardWelcomePence <= 0) {
    welcomed.add(userId);
    return { granted: false as const, amountPence: 0 };
  }
  const existing = await prisma.rewardClaim.findUnique({ where: { userId_day: { userId, day: "welcome" } }, select: { id: true } });
  if (existing) {
    welcomed.add(userId);
    return { granted: false as const, amountPence: 0 };
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { discordId: true } });
  if (!user?.discordId) return { granted: false as const, amountPence: 0 };
  const ip = await requestIp();
  if (await rewardAlreadyUsedOnNetwork(userId, ip, "welcome")) return { granted: false as const, amountPence: 0 };
  try {
    await prisma.$transaction(async (tx) => {
      await tx.rewardClaim.create({
        data: { userId, day: "welcome", streak: 0, amountPence: settings.rewardWelcomePence, ip },
      });
      await tx.user.update({ where: { id: userId }, data: { balancePence: { increment: settings.rewardWelcomePence } } });
      await tx.ledgerEntry.create({
        data: { userId, amountPence: settings.rewardWelcomePence, reason: "reward", note: "welcome" },
      });
    });
  } catch {
    const raced = await prisma.rewardClaim.findUnique({ where: { userId_day: { userId, day: "welcome" } }, select: { id: true } });
    if (raced) welcomed.add(userId);
    return { granted: false as const, amountPence: 0 };
  }
  welcomed.add(userId);
  return { granted: true as const, amountPence: settings.rewardWelcomePence };
}

export const rewardState = cache(async (userId: string) => {
  const settings = await getSettings();
  const ladder = rewardLadder(settings.rewardLadder);
  const day = londonDay();
  const claims = settings.rewardsEnabled
    ? await prisma.rewardClaim.findMany({
        where: { userId, day: { not: "welcome" } },
        orderBy: { day: "desc" },
        take: 40,
      })
    : [];
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { loyaltyPence: true, role: true, discordRoles: true, discordBoosting: true } });
  const loyaltyPence = account?.loyaltyPence ?? 0;
  const roles = account?.discordRoles ?? "";
  const blocked = hasDiscordRole(roles, "untrustworthy");
  const staff = !blocked && Boolean(staffBenefitTitle(account?.role ?? "customer", roles));
  const helper = !blocked && (hasRole(account?.role ?? "", "helper") || hasDiscordRole(roles, "helper"));
  const boost = !blocked && (Boolean(account?.discordBoosting) || hasDiscordRole(roles, "server booster"));
  const today = claims.find((claim) => claim.day === day);
  const previous = claims.find((claim) => claim.day !== day);
  const continued = previous?.day === addDays(day, -1);
  const nextStreak = today ? today.streak : continued && previous ? previous.streak + 1 : 1;
  const amountPence = today?.amountPence ?? scaledReward(dayAmount(ladder, nextStreak), loyaltyPence, staff, boost, helper);
  const month = day.slice(0, 7);
  const used = claims.filter((claim) => claim.day.startsWith(month)).reduce((sum, claim) => sum + claim.amountPence, 0);
  const capped = !today && used + amountPence > settings.rewardMonthlyCapPence;
  const displayDay = ((nextStreak - 1) % 7) + 1;
  const tomorrowAmount = scaledReward(dayAmount(ladder, (today?.streak ?? nextStreak) + 1), loyaltyPence, staff, boost, helper);
  const line = !settings.rewardsEnabled ? "" : today ? `${formatPence(tomorrowAmount)} tomorrow` : "Reward ready";
  return {
    enabled: settings.rewardsEnabled,
    claimed: Boolean(today),
    capped,
    streak: nextStreak,
    displayDay,
    amountPence,
    tomorrowAmount,
    line,
    marks: Array.from({ length: 7 }, (_, index) => index < (today ? displayDay : displayDay - 1)),
  };
});

export async function removeRewardClaim(claimId: string) {
  const claim = await prisma.rewardClaim.findUnique({ where: { id: claimId } });
  if (!claim) return;
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: claim.userId } });
    const take = Math.min(user?.balancePence ?? 0, Math.max(0, claim.amountPence));
    await tx.rewardClaim.delete({ where: { id: claim.id } });
    if (take > 0 && user) {
      await tx.user.update({ where: { id: user.id }, data: { balancePence: { decrement: take } } });
      const which = claim.day === "welcome" ? "welcome credit" : `day ${claim.streak} on ${claim.day}`;
      const taken = take === claim.amountPence ? formatPence(take) : `${formatPence(take)} of ${formatPence(claim.amountPence)}`;
      await tx.ledgerEntry.create({
        data: { userId: user.id, amountPence: -take, reason: "adjustment", note: `Reward removed, ${which}, ${taken}`, refType: "reward", refId: claim.id },
      });
    }
  });
}

export async function setNextRewardDay(userId: string, dayNumber: number) {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 7) return;
  const today = londonDay();
  const yesterday = addDays(today, -1);
  const todayClaim = await prisma.rewardClaim.findUnique({ where: { userId_day: { userId, day: today } } });
  if (todayClaim) {
    await prisma.rewardClaim.update({ where: { id: todayClaim.id }, data: { streak: dayNumber } });
    return;
  }
  await prisma.rewardClaim.upsert({
    where: { userId_day: { userId, day: yesterday } },
    create: { userId, day: yesterday, streak: dayNumber - 1, amountPence: 0, ip: "" },
    update: { streak: dayNumber - 1 },
  });
}

export async function claimReward(userId: string) {
  const settings = await getSettings();
  if (!settings.rewardsEnabled) return { ok: false as const, reason: "off" as const };
  const linked = await prisma.user.findUnique({ where: { id: userId }, select: { discordId: true } });
  if (!linked?.discordId) return { ok: false as const, reason: "discord" as const };
  const ladder = rewardLadder(settings.rewardLadder);
  const day = londonDay();
  const ip = await requestIp();
  if (await rewardAlreadyUsedOnNetwork(userId, ip, day)) return { ok: false as const, reason: "cap" as const };
  try {
    return await prisma.$transaction(async (tx) => {
      const claims = await tx.rewardClaim.findMany({
        where: { userId, day: { not: "welcome" } },
        orderBy: { day: "desc" },
        take: 40,
      });
      const account = await tx.user.findUnique({ where: { id: userId }, select: { loyaltyPence: true, role: true, discordRoles: true, discordBoosting: true, balancePence: true } });
      const roles = account?.discordRoles ?? "";
      const blocked = hasDiscordRole(roles, "untrustworthy");
      const staff = !blocked && Boolean(staffBenefitTitle(account?.role ?? "customer", roles));
      const helper = !blocked && (hasRole(account?.role ?? "", "helper") || hasDiscordRole(roles, "helper"));
      const boost = !blocked && (Boolean(account?.discordBoosting) || hasDiscordRole(roles, "server booster"));
      if (claims.some((claim) => claim.day === day)) {
        const today = claims.find((claim) => claim.day === day);
        return {
          ok: false as const,
          reason: "claimed" as const,
          balancePence: account?.balancePence ?? 0,
          streak: today?.streak ?? 1,
          nextAmount: scaledReward(dayAmount(ladder, (today?.streak ?? 1) + 1), account?.loyaltyPence ?? 0, staff, boost, helper),
        };
      }
      const previous = claims[0];
      const streak = previous?.day === addDays(day, -1) ? previous.streak + 1 : 1;
      const amountPence = scaledReward(dayAmount(ladder, streak), account?.loyaltyPence ?? 0, staff, boost, helper);
      const used = claims.filter((claim) => claim.day.startsWith(day.slice(0, 7))).reduce((sum, claim) => sum + claim.amountPence, 0);
      if (used + amountPence > settings.rewardMonthlyCapPence) return { ok: false as const, reason: "cap" as const };
      await tx.rewardClaim.create({ data: { userId, day, streak, amountPence, ip } });
      const user = await tx.user.update({ where: { id: userId }, data: { balancePence: { increment: amountPence } } });
      await tx.ledgerEntry.create({
        data: { userId, amountPence, reason: "reward", note: `Day ${streak}`, refType: "reward", refId: day },
      });
      return {
        ok: true as const,
        amountPence,
        balancePence: user.balancePence,
        streak,
        nextAmount: scaledReward(dayAmount(ladder, streak + 1), account?.loyaltyPence ?? 0, staff, boost, helper),
      };
    });
  } catch {
    return { ok: false as const, reason: "claimed" as const };
  }
}
