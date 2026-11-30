import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import { londonDay } from "./rewards";
import { benefitLevel, hasDiscordRole, levelFor, levelIndex, loyaltySnapshot, staffBenefitTitle, type LoyaltySnapshot } from "./loyalty-levels";
import { notifyUser } from "./discord-notify";
import { formatPence } from "./format";
import { hasRole } from "./roles";

function shiftMonth(month: string, delta: number) {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthStart(month: string) {
  return new Date(`${month}-01T00:00:00.000Z`);
}

async function grantMonthlyBonus(userId: string, pence: number, grantedMonth: string, staff = false) {
  const current = londonDay().slice(0, 7);
  if (grantedMonth === current) return;
  const level = benefitLevel(pence, staff);
  const previous = shiftMonth(current, -1);
  const topped = level.monthlyBps
    ? await prisma.topUp.aggregate({
        where: { userId, status: "approved", decidedAt: { gte: monthStart(previous), lt: monthStart(current) } },
        _sum: { amountPence: true },
      })
    : null;
  const credit = level.monthlyBps ? Math.round(((topped?._sum.amountPence ?? 0) * level.monthlyBps) / 10_000) : 0;
  const paid = await prisma.$transaction(async (tx) => {
    const claimed = await tx.user.updateMany({
      where: { id: userId, loyaltyBonusMonth: { not: current } },
      data: { loyaltyBonusMonth: current, ...(credit > 0 ? { balancePence: { increment: credit } } : {}) },
    });
    if (claimed.count === 1 && credit > 0) {
      await tx.ledgerEntry.create({
        data: { userId, amountPence: credit, reason: "reward", note: `${level.name} monthly bonus` },
      });
      return credit;
    }
    return 0;
  });
  if (paid > 0) notifyUser(userId, `${level.name} monthly bonus`, `${formatPence(paid)} is on your balance.`);
}

const reconciledAt = new Map<string, number>();
const RECONCILE_MS = 10 * 60_000;

export function noteLoyaltyStale(userId: string) {
  reconciledAt.delete(userId);
}

async function reconciledPence(userId: string, loyaltyPence: number) {
  const last = reconciledAt.get(userId) ?? 0;
  if (Date.now() - last < RECONCILE_MS) return loyaltyPence;
  reconciledAt.set(userId, Date.now());
  const sum = await prisma.topUp.aggregate({ where: { userId, status: "approved" }, _sum: { amountPence: true } });
  return Math.max(loyaltyPence, sum._sum.amountPence ?? 0);
}

export const loyaltyFor = cache(async (userId: string): Promise<LoyaltySnapshot> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { loyaltyPence: true, loyaltySeen: true, loyaltyBonusMonth: true, discountBps: true, role: true, discordRoles: true, discordBoosting: true },
  });
  if (!user) return loyaltySnapshot(0, "");
  const previous = levelFor(user.loyaltyPence);
  const pence = await reconciledPence(userId, user.loyaltyPence);
  if (pence > user.loyaltyPence) {
    await prisma.user.updateMany({ where: { id: userId, loyaltyPence: { lt: pence } }, data: { loyaltyPence: pence } });
    const next = levelFor(pence);
    if (!hasDiscordRole(user.discordRoles, "untrustworthy") && levelIndex(next.id) > levelIndex(previous.id) && next.id !== "member") {
      notifyUser(userId, `You reached ${next.name}`, next.perks[0] ? `${next.perks[0]}. The rest of this level is on your FameX account.` : "Your new benefits are on your FameX account.");
    }
  }
  const blocked = hasDiscordRole(user.discordRoles, "untrustworthy");
  const title = blocked ? null : staffBenefitTitle(user.role, user.discordRoles);
  const helper = !blocked && (hasRole(user.role, "helper") || hasDiscordRole(user.discordRoles, "helper"));
  const boost = !blocked && (user.discordBoosting || hasDiscordRole(user.discordRoles, "server booster"));
  await grantMonthlyBonus(userId, pence, user.loyaltyBonusMonth, Boolean(title));
  return loyaltySnapshot(pence, user.loyaltySeen, user.discountBps, title, boost, user.discordRoles, helper);
});

export async function loyaltyPenceForUsers(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, number>();
  const [users, sums] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, loyaltyPence: true } }),
    prisma.topUp.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds }, status: "approved" },
      _sum: { amountPence: true },
    }),
  ]);
  const topped = new Map(sums.map((row) => [row.userId, row._sum.amountPence ?? 0]));
  const result = new Map<string, number>();
  await Promise.all(
    users.map(async (user) => {
      const pence = Math.max(user.loyaltyPence, topped.get(user.id) ?? 0);
      result.set(user.id, pence);
      if (pence > user.loyaltyPence) {
        await prisma.user.updateMany({ where: { id: user.id, loyaltyPence: { lt: pence } }, data: { loyaltyPence: pence } });
      }
    }),
  );
  return result;
}
