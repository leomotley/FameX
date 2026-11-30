const { createHash, randomBytes } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { PrismaClient } = require("@prisma/client");

const panelPath = process.argv[2];
if (!panelPath) {
  console.error("Usage: node scripts/import-old-panel.js <panel.json>");
  process.exit(1);
}

const panel = JSON.parse(readFileSync(panelPath, "utf8"));
const prisma = new PrismaClient();

const OWNER_EMAIL = "theadmin@famex.media";
const LEGACY_PROVIDER_BASE = 8_000_000;

function gbpToPence(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function emailKey(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function legacyUserId(oldId) {
  return `legacy_u_${oldId}`;
}

function legacyAccountId(oldId) {
  return `legacy_a_${oldId}`;
}

function legacyOrderId(oldId) {
  return `legacy_o_${oldId}`;
}

function legacyTopUpId(oldId) {
  return `legacy_t_${oldId}`;
}

function legacyServiceId(oldId) {
  return `legacy_s_${oldId}`;
}

function referralCode() {
  return randomBytes(5).toString("hex");
}

function orderStatus(code) {
  switch (Number(code)) {
    case 0:
      return "Pending";
    case 1:
      return "In progress";
    case 2:
      return "Completed";
    case 3:
      return "Partial";
    case 4:
      return "Canceled";
    case 5:
      return "Processing";
    case 6:
      return "Failed";
    case 7:
      return "Error";
    case 8:
      return "Awaiting";
    default:
      return "Pending";
  }
}

function topUpStatus(code) {
  // Perfect Panel: 1 waiting, 2 paid, 3 expired, 4 cancelled/error
  switch (Number(code)) {
    case 2:
      return "approved";
    case 1:
      return "pending";
    default:
      return "rejected";
  }
}

function unixDate(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return new Date();
  return new Date(n * 1000);
}

function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function main() {
  const svcNames = new Map();
  const catNames = new Map();
  for (const row of panel.translations || []) {
    if (row.is_deleted) continue;
    const lang = String(row.language_code || "").toLowerCase();
    if (lang !== "en" && lang !== "en-gb") continue;
    if (Number(row.item) === 1) svcNames.set(Number(row.item_id), String(row.content || "").trim());
    if (Number(row.item) === 2) catNames.set(Number(row.item_id), String(row.content || "").trim());
  }

  const usedServiceIds = new Set((panel.orders || []).map((o) => Number(o.service)));
  const servicesToImport = (panel.services || []).filter((s) => usedServiceIds.has(Number(s.id)));

  let method = await prisma.paymentMethod.findFirst({ where: { name: "Legacy panel" } });
  if (!method) {
    method = await prisma.paymentMethod.create({
      data: {
        name: "Legacy panel",
        instructions: "Imported from the previous FameX panel.",
        provider: "legacy",
        minPence: 1,
        maxPence: 10_000_000,
        enabled: false,
        sortOrder: 99,
      },
    });
  }

  const existingUsers = await prisma.user.findMany({ select: { id: true, email: true, role: true, balancePence: true } });
  const byEmail = new Map(existingUsers.map((u) => [emailKey(u.email), u]));
  const userMap = new Map(); // oldId -> famex user id

  let usersCreated = 0;
  let usersLinked = 0;
  let usersSkippedOwner = 0;

  for (const old of panel.users || []) {
    const email = emailKey(old.email);
    if (!email) continue;
    const existing = byEmail.get(email);
    const banned = Number(old.status) === 1;
    const disabled = Number(old.status) >= 3;
    const emailVerified = Number(old.status) !== 2;
    const balancePence = gbpToPence(old.balance);
    const createdAt = unixDate(old.created);
    const updatedAt = unixDate(old.last_auth || old.created);

    if (existing) {
      userMap.set(Number(old.id), existing.id);
      usersLinked++;
      if (existing.role === "owner" || email === OWNER_EMAIL) {
        usersSkippedOwner++;
        continue;
      }
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          name: String(old.username || existing.email).slice(0, 64) || "Customer",
          balancePence,
          banned,
          disabled,
          emailVerified,
          signupIp: String(old.lastip || "").slice(0, 200),
        },
      });
      const account = await prisma.account.findFirst({
        where: { userId: existing.id, providerId: "credential" },
      });
      if (account) {
        await prisma.account.update({
          where: { id: account.id },
          data: { password: String(old.password || account.password), updatedAt },
        });
      } else if (old.password) {
        await prisma.account.create({
          data: {
            id: legacyAccountId(old.id),
            accountId: existing.id,
            providerId: "credential",
            userId: existing.id,
            password: String(old.password),
            createdAt,
            updatedAt,
          },
        });
      }
      continue;
    }

    const id = legacyUserId(old.id);
    await prisma.user.create({
      data: {
        id,
        name: String(old.username || email).slice(0, 64) || "Customer",
        email,
        emailKey: email,
        emailVerified,
        role: "customer",
        balancePence,
        discountBps: 0,
        referralCode: `l${String(old.id).padStart(9, "0")}${createHash("sha1").update(String(old.id)).digest("hex").slice(0, 4)}`,
        signupIp: String(old.lastip || "").slice(0, 200),
        banned,
        disabled,
        createdAt,
        updatedAt,
      },
    });
    if (old.password) {
      await prisma.account.create({
        data: {
          id: legacyAccountId(old.id),
          accountId: id,
          providerId: "credential",
          userId: id,
          password: String(old.password),
          createdAt,
          updatedAt,
        },
      });
    }
    byEmail.set(email, { id, email, role: "customer", balancePence });
    userMap.set(Number(old.id), id);
    usersCreated++;
  }

  // Second pass: referrals
  let referrals = 0;
  for (const old of panel.users || []) {
    const childId = userMap.get(Number(old.id));
    const parentId = old.referrer_id != null ? userMap.get(Number(old.referrer_id)) : null;
    if (!childId || !parentId || childId === parentId) continue;
    await prisma.user.update({ where: { id: childId }, data: { referredById: parentId } });
    referrals++;
  }

  console.log(`Users created=${usersCreated} linked=${usersLinked} ownerProtected=${usersSkippedOwner} referrals=${referrals}`);

  // Services referenced by orders
  let servicesCreated = 0;
  for (const batch of chunk(servicesToImport, 100)) {
    const data = batch.map((s) => {
      const id = Number(s.id);
      const cat = catNames.get(Number(s.category_id)) || "Legacy";
      const name = svcNames.get(id) || `Legacy service ${id}`;
      const ratePence = Math.max(0, Math.round(Number(s.price || 0)));
      return {
        id: legacyServiceId(id),
        providerServiceId: LEGACY_PROVIDER_BASE + id,
        providerName: name.slice(0, 240),
        providerCategory: cat.slice(0, 120),
        providerRateUsdMicros: ratePence * 10_000,
        providerMin: Math.max(1, Number(s.min) || 1),
        providerMax: Math.max(Number(s.min) || 1, Number(s.max) || 1),
        providerType: "default",
        nameOverride: name.slice(0, 240),
        description: "Imported from the previous FameX panel.",
        enabled: false,
        available: false,
        rateOverridePence: ratePence || null,
      };
    });
    const result = await prisma.service.createMany({ data, skipDuplicates: true });
    servicesCreated += result.count;
  }
  console.log(`Services created=${servicesCreated} (of ${servicesToImport.length} used in orders)`);

  const existingOrderNumbers = new Set(
    (await prisma.order.findMany({ select: { number: true } })).map((o) => o.number),
  );

  let ordersCreated = 0;
  let ordersSkipped = 0;
  for (const batch of chunk(panel.orders || [], 50)) {
    for (const o of batch) {
      const userId = userMap.get(Number(o.user_id));
      if (!userId) {
        ordersSkipped++;
        continue;
      }
      const serviceId = legacyServiceId(Number(o.service));
      const service = await prisma.service.findUnique({ where: { id: serviceId }, select: { id: true } });
      if (!service) {
        ordersSkipped++;
        continue;
      }
      let number = Number(o.id);
      if (!Number.isFinite(number) || number <= 0 || existingOrderNumbers.has(number)) {
        number = 2_000_000 + Number(o.id);
      }
      existingOrderNumbers.add(number);
      const createdAt = unixDate(o.created);
      const updatedAt = unixDate(o.date_update || o.created);
      const status = orderStatus(o.status);
      try {
        await prisma.order.create({
          data: {
            id: legacyOrderId(o.id),
            number,
            userId,
            serviceId,
            providerOrderId: o.external_id ? String(o.external_id).slice(0, 200) : null,
            link: String(o.link || "").slice(0, 1000),
            quantity: Math.max(0, Number(o.quantity) || 0),
            chargePence: gbpToPence(o.charge),
            providerCostUsdCents: Math.max(0, Math.round(Number(o.cost || 0) * 100)),
            fxMicros: 790_000,
            status,
            startCount: o.start_count == null ? null : String(o.start_count),
            remains: o.remains == null ? null : String(o.remains),
            extras: JSON.stringify({ legacyPanel: true, legacyOrderId: o.id, api: o.api, mode: o.mode }),
            createdAt,
            updatedAt,
            completedAt: status === "Completed" ? updatedAt : null,
          },
        });
        ordersCreated++;
      } catch (error) {
        ordersSkipped++;
        if (!String(error.message || "").includes("Unique constraint")) {
          console.warn(`order ${o.id}:`, error.message);
        }
      }
    }
  }
  console.log(`Orders created=${ordersCreated} skipped=${ordersSkipped}`);

  let topUpsCreated = 0;
  let topUpsSkipped = 0;
  for (const batch of chunk(panel.payments || [], 50)) {
    for (const pay of batch) {
      const userId = userMap.get(Number(pay.user_id));
      if (!userId) {
        topUpsSkipped++;
        continue;
      }
      const createdAt = unixDate(pay.created);
      const decidedAt = Number(pay.completed) > 0 ? unixDate(pay.completed) : Number(pay.updated) > 0 ? unixDate(pay.updated) : null;
      try {
        await prisma.topUp.create({
          data: {
            id: legacyTopUpId(pay.id),
            userId,
            methodId: method.id,
            amountPence: gbpToPence(pay.amount),
            feePence: 0,
            reference: String(pay.comment || `legacy-payment-${pay.id}`).slice(0, 200) || `legacy-payment-${pay.id}`,
            status: topUpStatus(pay.status),
            createdAt,
            decidedAt,
          },
        });
        topUpsCreated++;
      } catch (error) {
        topUpsSkipped++;
        if (!String(error.message || "").includes("Unique constraint")) {
          console.warn(`payment ${pay.id}:`, error.message);
        }
      }
    }
  }
  console.log(`TopUps created=${topUpsCreated} skipped=${topUpsSkipped}`);

  // Opening ledger markers for imported balances (skip owner)
  let ledger = 0;
  for (const old of panel.users || []) {
    const userId = userMap.get(Number(old.id));
    if (!userId) continue;
    const email = emailKey(old.email);
    if (email === OWNER_EMAIL) continue;
    const amountPence = gbpToPence(old.balance);
    if (amountPence === 0) continue;
    const existing = await prisma.ledgerEntry.findFirst({
      where: { userId, reason: "legacy_import", refId: String(old.id) },
      select: { id: true },
    });
    if (existing) continue;
    await prisma.ledgerEntry.create({
      data: {
        userId,
        amountPence,
        reason: "legacy_import",
        refType: "panel_user",
        refId: String(old.id),
        note: "Balance imported from previous FameX panel",
        createdAt: unixDate(old.created),
      },
    });
    ledger++;
  }
  console.log(`Ledger markers=${ledger}`);

  console.log(
    JSON.stringify(
      {
        ok: true,
        users: await prisma.user.count(),
        orders: await prisma.order.count(),
        services: await prisma.service.count(),
        topUps: await prisma.topUp.count(),
        ledger: await prisma.ledgerEntry.count(),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
