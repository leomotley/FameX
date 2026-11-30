import { randomBytes } from "node:crypto";
import type { Prisma, Service } from "@prisma/client";
import { featuredService } from "./catalogue-name";
import { isStaff } from "./roles";
import { prisma } from "./db";
import { chargeForQuantity, estimateProviderCents, listRatePence, usdCentsToGbpPence, usdStringToCents } from "./money";
import { DELAY_MINUTES, isExpiry, isHttpLink, linesOf, orderKind } from "./order-kind";
import { getSettings } from "./settings";
import { ProviderError, providerDropped, providerFunds, publicProviderMessage, smm } from "./smm";
import { loyaltyFor } from "./loyalty";
import { notifyUser } from "./discord-notify";
import { formatPence } from "./format";
import { unlistService } from "./services";

const FINAL_STATUSES = new Set(["Completed", "Partial", "Canceled", "Cancelled", "Refunded", "Failed"]);

export type OrderInput = {
  userId: string;
  serviceId: string;
  idempotencyKey: string;
  link?: string;
  quantity?: number;
  comments?: string;
  usernames?: string;
  username?: string;
  answerNumber?: string;
  groups?: string;
  min?: number;
  max?: number;
  posts?: number;
  oldPosts?: number;
  delay?: number;
  expiry?: string;
  runs?: number;
  interval?: number;
};

export type OrderResult =
  | { ok: true; number: number; balancePence: number }
  | { ok: false; error: "insufficient" | "unavailable" | "invalid" | "link" | "quantity" | "provider" | "generic" | "paused" };

function integerInRange(value: number | undefined, min: number, max: number) {
  if (value === undefined || !Number.isInteger(value)) return false;
  return value >= min && value <= max;
}

function packageQuantity(service: Service) {
  if (service.providerMin > 0 && service.providerMin === service.providerMax) return service.providerMin;
  if (service.providerMin > 0) return service.providerMin;
  if (service.providerMax > 0) return service.providerMax;
  return 1000;
}

function buildPayload(service: Service, input: OrderInput, billableQuantity: number) {
  const kind = orderKind(service.providerType);
  const payload: Record<string, string> = {
    action: "add",
    service: String(service.providerServiceId),
  };

  if (kind === "subscription") {
    payload.username = input.username!.replace(/^@/, "");
    payload.min = String(input.min);
    payload.max = String(input.max);
    payload.delay = String(input.delay);
    if (input.posts) payload.posts = String(input.posts);
    if (input.oldPosts) payload.old_posts = String(input.oldPosts);
    if (input.expiry) payload.expiry = input.expiry;
    return { payload, link: "", quantity: billableQuantity };
  }

  const link = input.link!.trim();
  payload.link = link;

  if (kind === "package") return { payload, link, quantity: billableQuantity };
  if (kind === "comments") {
    payload.comments = linesOf(input.comments ?? "").join("\n");
    return { payload, link, quantity: billableQuantity };
  }
  if (kind === "mentions") {
    payload.usernames = linesOf(input.usernames ?? "").join("\n");
    return { payload, link, quantity: billableQuantity };
  }
  if (kind === "comment_likes") {
    payload.quantity = String(input.quantity);
    payload.username = input.username!.replace(/^@/, "");
    return { payload, link, quantity: billableQuantity };
  }
  if (kind === "poll") {
    payload.quantity = String(input.quantity);
    payload.answer_number = input.answerNumber!.trim();
    return { payload, link, quantity: billableQuantity };
  }
  if (kind === "invites") {
    payload.quantity = String(input.quantity);
    payload.groups = linesOf(input.groups ?? "").join("\n");
    return { payload, link, quantity: billableQuantity };
  }

  payload.quantity = String(input.quantity);
  if (input.runs && input.runs > 1) payload.runs = String(input.runs);
  if (input.interval) payload.interval = String(input.interval);
  return { payload, link, quantity: billableQuantity };
}

function validated(service: Service, input: OrderInput) {
  const kind = orderKind(service.providerType);
  if (kind === "subscription") {
    const username = input.username?.trim().replace(/^@/, "") ?? "";
    if (!/^[A-Za-z0-9._]{1,64}$/.test(username)) return null;
    if (!integerInRange(input.min, 1, 1_000_000) || !integerInRange(input.max, 1, 1_000_000) || input.min! > input.max!) return null;
    if (input.delay === undefined || !DELAY_MINUTES.includes(input.delay)) return null;
    if (input.posts !== undefined && !integerInRange(input.posts, 0, 100_000)) return null;
    if (input.oldPosts !== undefined && !integerInRange(input.oldPosts, 0, 100_000)) return null;
    if (input.expiry && !isExpiry(input.expiry)) return null;
    const posts = (input.posts ?? 0) + (input.oldPosts ?? 0);
    const quantity = input.max! * (posts > 0 ? posts : 1);
    return { quantity };
  }

  if (!input.link || !isHttpLink(input.link)) return null;

  if (kind === "package") return { quantity: packageQuantity(service) };

  if (kind === "comments" || kind === "mentions" || kind === "invites") {
    const source = kind === "comments" ? input.comments : kind === "mentions" ? input.usernames : input.groups;
    const count = linesOf(source ?? "").length;
    if (!integerInRange(count, Math.max(service.providerMin, 1), Math.max(service.providerMax, service.providerMin))) return null;
    if ((source ?? "").length > 8000) return null;
    return { quantity: count };
  }

  if (!integerInRange(input.quantity, service.providerMin, service.providerMax)) return null;
  if (kind === "comment_likes" && !/^[A-Za-z0-9._]{1,64}$/.test(input.username?.trim().replace(/^@/, "") ?? "")) return null;
  if (kind === "poll" && !/^\d{1,4}$/.test(input.answerNumber?.trim() ?? "")) return null;
  if (kind === "default") {
    if (input.runs !== undefined && !integerInRange(input.runs, 1, 100)) return null;
    if (input.interval !== undefined && !integerInRange(input.interval, 1, 1440)) return null;
  }
  return { quantity: input.quantity! };
}

function queueDiscordRoles(userId: string) {
  void import("./discord-roles")
    .then((mod) => mod.syncDiscordRolesForUser(userId))
    .catch(() => undefined);
}

async function refund(orderId: string, userId: string, chargePence: number, providerError: string) {
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: { notIn: [...FINAL_STATUSES] } },
      data: { status: "Failed", providerError },
    });
    if (claimed.count !== 1) return;
    await tx.user.update({ where: { id: userId }, data: { balancePence: { increment: chargePence } } });
    await tx.ledgerEntry.create({
      data: { userId, amountPence: chargePence, reason: "refund", refType: "order", refId: orderId, note: "Order rejected" },
    });
  });
  queueDiscordRoles(userId);
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { number: true } });
  if (order) notifyUser(userId, `Order ${order.number} did not go through`, `${formatPence(chargePence)} is back on your balance.`);
}

export async function placeOrder(input: OrderInput): Promise<OrderResult> {
  const idempotencyKey = input.idempotencyKey.trim() || randomBytes(16).toString("hex");
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(idempotencyKey)) return { ok: false, error: "invalid" };
  input = { ...input, idempotencyKey };

  const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) {
    if (existing.userId !== input.userId) return { ok: false, error: "invalid" };
    if (existing.status === "Failed") {
      await prisma.order.update({ where: { id: existing.id }, data: { idempotencyKey: null } });
    } else {
      const user = await prisma.user.findUnique({ where: { id: input.userId } });
      return { ok: true, number: existing.number, balancePence: user?.balancePence ?? 0 };
    }
  }

  const [service, user, settings] = await Promise.all([
    prisma.service.findUnique({ where: { id: input.serviceId } }),
    prisma.user.findUnique({ where: { id: input.userId } }),
    getSettings(),
  ]);

  if (!service || !service.enabled || !service.available || !user || user.banned || user.disabled) return { ok: false, error: "unavailable" };
  if (!isStaff(user.role) && !featuredService(service.providerServiceId)) return { ok: false, error: "unavailable" };
  if (!isStaff(user.role) && (settings.maintenance || !settings.ordersOpen)) return { ok: false, error: "paused" };
  const checked = validated(service, input);
  if (!checked) {
    const kind = orderKind(service.providerType);
    if (kind !== "subscription" && (!input.link || !isHttpLink(input.link))) return { ok: false, error: "link" };
    return { ok: false, error: "quantity" };
  }

  const loyalty = await loyaltyFor(user.id);
  const ratePence = listRatePence(service, settings, loyalty.appliedBps);
  const chargePence = chargeForQuantity(checked.quantity, ratePence);
  const prepared = buildPayload(service, input, checked.quantity);
  const costCents = estimateProviderCents(checked.quantity, service.providerRateUsdMicros);

  let created: { id: string; number: number } | null = null;
  try {
    created = await prisma.$transaction(async (tx) => {
      const again = await tx.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (again) return { id: again.id, number: again.number, replay: true as const };
      const debit = await tx.user.updateMany({
        where: { id: user.id, banned: false, balancePence: { gte: chargePence } },
        data: { balancePence: { decrement: chargePence } },
      });
      if (debit.count !== 1) throw new Error("INSUFFICIENT");
      const last = await tx.order.aggregate({ _max: { number: true } });
      const number = (last._max.number ?? 1000) + 1;
      const order = await tx.order.create({
        data: {
          number,
          userId: user.id,
          serviceId: service.id,
          link: prepared.link,
          quantity: prepared.quantity,
          chargePence,
          providerCostUsdCents: costCents,
          fxMicros: settings.usdToGbpMicros,
          status: "Pending",
          idempotencyKey: input.idempotencyKey,
          extras: JSON.stringify({ kind: orderKind(service.providerType) }),
        },
      });
      await tx.ledgerEntry.create({
        data: { userId: user.id, amountPence: -chargePence, reason: "order", refType: "order", refId: order.id },
      });
      return { id: order.id, number, replay: false as const };
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT") return { ok: false, error: "insufficient" };
    return { ok: false, error: "generic" };
  }

  if (!created) return { ok: false, error: "generic" };
  const replayed = await prisma.order.findUnique({ where: { id: created.id } });
  if (replayed?.status === "Failed") return { ok: false, error: "provider" };
  if (replayed?.providerOrderId) {
    const fresh = await prisma.user.findUnique({ where: { id: user.id } });
    queueDiscordRoles(user.id);
    return { ok: true, number: created.number, balancePence: fresh?.balancePence ?? 0 };
  }

  try {
    const response = await smm(prepared.payload);
    const record = response && typeof response === "object" ? (response as { order?: unknown }) : null;
    const providerOrderId = record?.order !== undefined ? String(record.order) : "";
    if (!providerOrderId) throw new ProviderError("The provider didn't return an order.");
    await prisma.order.update({ where: { id: created.id }, data: { providerOrderId, status: "Pending", providerError: null } });
  } catch (error) {
    const message = error instanceof ProviderError ? error.message : "The provider didn't respond.";
    if (providerFunds(message)) {
      await prisma.order.update({
        where: { id: created.id },
        data: {
          status: "Queued",
          providerError: null,
          extras: JSON.stringify({ kind: orderKind(service.providerType), payload: prepared.payload }),
        },
      });
      const fresh = await prisma.user.findUnique({ where: { id: user.id } });
      queueDiscordRoles(user.id);
      notifyUser(user.id, `Order ${created.number} is in`, "FameX will message you here when it finishes.");
      return { ok: true, number: created.number, balancePence: fresh?.balancePence ?? 0 };
    }
    if (providerDropped(message)) await unlistService(service.id);
    await refund(created.id, user.id, chargePence, message.slice(0, 240));
    const code = publicProviderMessage(message);
    if (code === "unavailable") return { ok: false, error: "unavailable" };
    if (code === "link") return { ok: false, error: "link" };
    if (code === "quantity") return { ok: false, error: "quantity" };
    if (code === "provider") return { ok: false, error: "provider" };
    return { ok: false, error: "generic" };
  }

  const fresh = await prisma.user.findUnique({ where: { id: user.id } });
  queueDiscordRoles(user.id);
  notifyUser(user.id, `Order ${created.number} is in`, "FameX will message you here when it finishes.");
  return { ok: true, number: created.number, balancePence: fresh?.balancePence ?? 0 };
}

type StatusRow = {
  charge?: string;
  start_count?: string;
  status?: string;
  remains?: string;
  error?: string;
};

export async function syncOrders(where: Prisma.OrderWhereInput) {
  await submitQueuedOrders().catch(() => undefined);
  const open = await prisma.order.findMany({
    where: { ...where, providerOrderId: { not: null }, status: { notIn: [...FINAL_STATUSES] } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  if (open.length === 0) return;
  const data = await smm({ action: "status", orders: open.map((order) => order.providerOrderId).join(",") });
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  const record = data as Record<string, StatusRow>;

  await prisma.$transaction(
    open.flatMap((order) => {
      const row = record[order.providerOrderId ?? ""];
      if (!row || row.error || !row.status) return [];
      return [
        prisma.order.update({
          where: { id: order.id },
          data: {
            status: row.status,
            startCount: row.start_count ?? order.startCount,
            remains: row.remains ?? order.remains,
            providerCostUsdCents: row.charge ? usdStringToCents(row.charge) : order.providerCostUsdCents,
            ...((row.status === "Completed" || row.status === "Partial") && !order.completedAt ? { completedAt: new Date() } : {}),
          },
        }),
      ];
    }),
  );
  for (const order of open) {
    const row = record[order.providerOrderId ?? ""];
    if (!row?.status || row.status === order.status) continue;
    const title =
      row.status === "Completed" ? `Order ${order.number} is complete` : row.status === "Partial" ? `Order ${order.number} finished partially` : ["Canceled", "Cancelled", "Refunded", "Failed"].includes(row.status) ? `Order ${order.number} is ${row.status.toLowerCase()}` : "";
    if (title) notifyUser(order.userId, title, "Open your orders on FameX for the latest detail.");
  }
}

async function submitQueuedOrders() {
  await adoptFundsFailures();
  const queued = await prisma.order.findMany({
    where: { status: "Queued", providerOrderId: null },
    include: { service: true },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  for (const order of queued) {
    const claimed = await prisma.order.updateMany({
      where: { id: order.id, status: "Queued", providerOrderId: null },
      data: { status: "Sending" },
    });
    if (claimed.count !== 1) continue;
    try {
      const response = await smm(storedPayload(order));
      const record = response && typeof response === "object" ? (response as { order?: unknown }) : null;
      const providerOrderId = record?.order !== undefined ? String(record.order) : "";
      if (!providerOrderId) throw new ProviderError("The provider didn't return an order.");
      await prisma.order.update({ where: { id: order.id }, data: { providerOrderId, status: "Pending", providerError: null } });
    } catch (error) {
      const message = error instanceof ProviderError ? error.message : "The provider didn't respond.";
      if (providerFunds(message)) {
        await prisma.order.update({ where: { id: order.id }, data: { status: "Queued", providerError: null } });
        return;
      }
      if (providerDropped(message)) await unlistService(order.serviceId);
      await refund(order.id, order.userId, order.chargePence, message.slice(0, 240));
    }
  }
}

async function adoptFundsFailures() {
  const rows = await prisma.order.findMany({
    where: { status: "Failed", providerError: { contains: "fund" } },
    include: { service: true },
    take: 20,
  });
  for (const order of rows) {
    if (!providerFunds(order.providerError ?? "")) {
      await prisma.order.update({ where: { id: order.id }, data: { providerError: null } });
      continue;
    }
    await prisma.$transaction(async (tx) => {
      const debit = await tx.user.updateMany({
        where: { id: order.userId, banned: false, balancePence: { gte: order.chargePence } },
        data: { balancePence: { decrement: order.chargePence } },
      });
      if (debit.count !== 1) {
        await tx.order.update({ where: { id: order.id }, data: { providerError: null } });
        return;
      }
      await tx.ledgerEntry.create({
        data: { userId: order.userId, amountPence: -order.chargePence, reason: "order", refType: "order", refId: order.id },
      });
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "Queued",
          providerError: null,
          extras: JSON.stringify({ payload: storedPayload(order) }),
        },
      });
    });
  }
}

function storedPayload(order: { extras: string; link: string; quantity: number; service: { providerServiceId: number } }) {
  try {
    const parsed = JSON.parse(order.extras) as { payload?: Record<string, string> };
    if (parsed.payload && parsed.payload.action && parsed.payload.service) return parsed.payload;
  } catch {
    return fallbackPayload(order);
  }
  return fallbackPayload(order);
}

function fallbackPayload(order: { link: string; quantity: number; service: { providerServiceId: number } }) {
  return {
    action: "add",
    service: String(order.service.providerServiceId),
    link: order.link,
    quantity: String(order.quantity),
  };
}

export async function requestRefill(userId: string, number: number, owner = false) {
  const order = await prisma.order.findFirst({
    where: { number, ...(owner ? {} : { userId }) },
    include: { service: true },
  });
  if (!order?.providerOrderId || !order.service.refill) return { ok: false as const };
  if (order.status !== "Completed" && order.status !== "Partial") return { ok: false as const };
  const response = await smm({ action: "refill", order: order.providerOrderId });
  const refillId = response && typeof response === "object" && "refill" in response ? String((response as { refill: unknown }).refill) : "";
  if (!refillId || refillId === "[object Object]") return { ok: false as const };
  await prisma.refill.create({ data: { orderId: order.id, providerRefillId: refillId, status: "Pending" } });
  return { ok: true as const };
}

function refundablePence(order: { chargePence: number; quantity: number; remains: string | null }) {
  const remains = Number(order.remains);
  if (!order.remains || !Number.isFinite(remains) || order.quantity <= 0) return order.chargePence;
  const portion = Math.min(Math.max(remains, 0), order.quantity) / order.quantity;
  return Math.round(order.chargePence * portion);
}

function cancelAccepted(data: unknown, providerOrderId: string) {
  const rows = Array.isArray(data) ? data : [data];
  const row = rows.find((item) => item && typeof item === "object" && String((item as { order?: unknown }).order) === providerOrderId) ?? rows[0];
  if (!row || typeof row !== "object") return false;
  const cancel = (row as { cancel?: unknown }).cancel;
  return cancel === 1 || cancel === "1";
}

async function settleCancel(order: { id: string; userId: string; chargePence: number; quantity: number; remains: string | null }) {
  const amount = refundablePence(order);
  await prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({ where: { id: order.id } });
    if (!current || FINAL_STATUSES.has(current.status)) return;
    const claimed = await tx.order.updateMany({
      where: { id: order.id, status: current.status },
      data: { status: "Cancelled", providerError: null },
    });
    if (claimed.count !== 1) return;
    if (amount > 0) {
      await tx.user.update({ where: { id: order.userId }, data: { balancePence: { increment: amount } } });
      await tx.ledgerEntry.create({
        data: { userId: order.userId, amountPence: amount, reason: "refund", refType: "order", refId: order.id, note: "Order cancelled" },
      });
    }
  });
  queueDiscordRoles(order.userId);
}

export async function requestCancel(userId: string, number: number, owner = false) {
  const order = await prisma.order.findFirst({
    where: { number, ...(owner ? {} : { userId }) },
    include: { service: true },
  });
  if (!order || FINAL_STATUSES.has(order.status)) return { ok: false as const };
  if (!order.providerOrderId) {
    if (order.status !== "Queued" && order.status !== "Sending") return { ok: false as const };
    await settleCancel(order);
    return { ok: true as const };
  }
  if (!order.service.cancel) return { ok: false as const };
  try {
    const response = await smm({ action: "cancel", orders: order.providerOrderId });
    if (!cancelAccepted(response, order.providerOrderId)) return { ok: false as const };
  } catch {
    return { ok: false as const };
  }
  await settleCancel(order);
  return { ok: true as const };
}

export async function refillStatus(userId: string, refillId: string) {
  const refill = await prisma.refill.findFirst({
    where: { providerRefillId: refillId, order: { userId } },
  });
  if (!refill) return null;
  const data = await smm({ action: "refill_status", refill: refillId });
  const status = data && typeof data === "object" && "status" in data ? String((data as { status?: unknown }).status ?? "") : "";
  if (status) await prisma.refill.update({ where: { id: refill.id }, data: { status } });
  return { status: status || refill.status };
}

export { usdCentsToGbpPence };
