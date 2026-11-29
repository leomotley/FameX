const { readFileSync } = require("node:fs");
const { PrismaClient } = require("@prisma/client");

const data = JSON.parse(readFileSync("prisma/sqlite-export.json", "utf8"));
const prisma = new PrismaClient();

const BOOL_FIELDS = new Set([
  "emailVerified",
  "twoFactorEnabled",
  "banned",
  "disabled",
  "verified",
  "registrationOpen",
  "maintenance",
  "ordersOpen",
  "referralEnabled",
  "rewardsEnabled",
  "refill",
  "cancel",
  "enabled",
  "available",
  "sandbox",
  "used",
]);

const DATE_FIELDS = new Set([
  "createdAt",
  "updatedAt",
  "expiresAt",
  "accessTokenExpiresAt",
  "refreshTokenExpiresAt",
  "lockedUntil",
  "completedAt",
  "decidedAt",
  "lastUsedAt",
]);

function convertRow(row) {
  const out = { ...row };
  for (const key of Object.keys(out)) {
    if (out[key] === undefined) continue;
    if (BOOL_FIELDS.has(key) && (out[key] === 0 || out[key] === 1)) {
      out[key] = Boolean(out[key]);
    }
    if (DATE_FIELDS.has(key) && out[key] != null) {
      if (typeof out[key] === "number" || typeof out[key] === "string") {
        out[key] = new Date(out[key]);
      }
    }
  }
  return out;
}

async function createMany(model, rows, label) {
  if (!rows?.length) {
    console.log(`${label}: 0`);
    return;
  }
  const converted = rows.map(convertRow);
  // insert in chunks to avoid payload limits
  const chunk = 100;
  for (let i = 0; i < converted.length; i += chunk) {
    const slice = converted.slice(i, i + chunk);
    await model.createMany({ data: slice, skipDuplicates: true });
  }
  console.log(`${label}: ${converted.length}`);
}

async function main() {
  // Users may self-reference via referredById
  const users = (data.User || []).map(convertRow);
  const userRefs = users.map((u) => ({ id: u.id, referredById: u.referredById ?? null }));
  for (const u of users) u.referredById = null;
  await createMany(prisma.user, users, "User");
  for (const ref of userRefs) {
    if (ref.referredById) {
      await prisma.user.update({
        where: { id: ref.id },
        data: { referredById: ref.referredById },
      });
    }
  }

  await createMany(prisma.setting, data.Setting, "Setting");
  await createMany(prisma.categoryOverride, data.CategoryOverride, "CategoryOverride");
  await createMany(prisma.service, data.Service, "Service");
  await createMany(prisma.paymentMethod, data.PaymentMethod, "PaymentMethod");
  await createMany(prisma.contentBlock, data.ContentBlock, "ContentBlock");
  await createMany(prisma.oauthClient, data.OauthClient, "OauthClient");

  await createMany(prisma.session, data.Session, "Session");
  await createMany(prisma.account, data.Account, "Account");
  await createMany(prisma.twoFactor, data.TwoFactor, "TwoFactor");
  await createMany(prisma.verification, data.Verification, "Verification");
  await createMany(prisma.apiKey, data.ApiKey, "ApiKey");
  await createMany(prisma.rewardClaim, data.RewardClaim, "RewardClaim");
  await createMany(prisma.discordCode, data.DiscordCode, "DiscordCode");
  await createMany(prisma.discordOrder, data.DiscordOrder, "DiscordOrder");

  await createMany(prisma.order, data.Order, "Order");
  await createMany(prisma.refill, data.Refill, "Refill");
  await createMany(prisma.topUp, data.TopUp, "TopUp");
  await createMany(prisma.ledgerEntry, data.LedgerEntry, "LedgerEntry");
  await createMany(prisma.ticket, data.Ticket, "Ticket");
  await createMany(prisma.ticketMessage, data.TicketMessage, "TicketMessage");
  await createMany(prisma.oauthGrant, data.OauthGrant, "OauthGrant");
  await createMany(prisma.oauthToken, data.OauthToken, "OauthToken");
  await createMany(prisma.auditLog, data.AuditLog, "AuditLog");

  const checks = [
    ["User", () => prisma.user.count()],
    ["Service", () => prisma.service.count()],
    ["Order", () => prisma.order.count()],
    ["LedgerEntry", () => prisma.ledgerEntry.count()],
    ["Session", () => prisma.session.count()],
    ["TopUp", () => prisma.topUp.count()],
    ["RewardClaim", () => prisma.rewardClaim.count()],
    ["AuditLog", () => prisma.auditLog.count()],
  ];
  console.log("--- Neon counts ---");
  for (const [name, fn] of checks) {
    console.log(`${name}: ${await fn()}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
