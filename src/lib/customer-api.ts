import { randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { serviceDisplay } from "./catalogue-name";
import { prisma } from "./db";
import { parsePoundsToPence } from "./format";
import { depositFeePence, penceToRateString } from "./money";
import { placeOrder, refillStatus, requestCancel, requestRefill } from "./orders";
import { averageFulfilmentByService, categoryNames, toServiceView } from "./services";
import { isStaff } from "./roles";
import { loyaltyFor } from "./loyalty";
import { getSettings } from "./settings";

function orderError(error: string) {
  if (error === "insufficient") return "Not enough funds";
  if (error === "link") return "Invalid link";
  if (error === "quantity") return "Quantity is out of range";
  if (error === "unavailable") return "Service not found";
  if (error === "paused") return "Ordering is paused";
  return "Order could not be placed";
}

function money(pence: number) {
  return (pence / 100).toFixed(4).replace(/0+$/, "").replace(/\.$/, "") || "0";
}

export async function runCustomerAction(user: User, params: Record<string, string>, origin: string) {
  const action = params.action;
  if (!isStaff(user.role) && action !== "balance") {
    const settings = await getSettings();
    if (settings.maintenance) return { error: "FameX is in maintenance." };
  }

  if (action === "balance") {
    return { balance: money(user.balancePence), currency: "GBP" };
  }

  if (action === "services") {
    const [services, categories, settings] = await Promise.all([
      prisma.service.findMany({ where: { featured: true, enabled: true, available: true }, orderBy: [{ featuredSort: "asc" }, { providerServiceId: "asc" }] }),
      categoryNames(),
      getSettings(),
    ]);
    const [loyalty, averages] = await Promise.all([loyaltyFor(user.id), averageFulfilmentByService(services.map((service) => service.id))]);
    return services.map((service) => {
      const view = toServiceView(service, categories, settings, loyalty.appliedBps, averages.get(service.id) ?? null);
      return {
        service: view.providerServiceId,
        name: view.name,
        detail: view.detail,
        type: service.providerType,
        category: view.category,
        rate: penceToRateString(view.ratePence),
        min: String(view.min),
        max: String(view.max),
        refill: view.refill,
        cancel: view.cancel,
        average_time: view.averageTime,
      };
    });
  }

  if (action === "add") {
    const serviceId = Number(params.service);
    const service = await prisma.service.findFirst({
      where: { providerServiceId: serviceId, featured: true, enabled: true, available: true },
    });
    if (!service) return { error: "Service not found" };
    const result = await placeOrder({
      userId: user.id,
      serviceId: service.id,
      idempotencyKey: randomBytes(16).toString("hex"),
      link: params.link,
      quantity: params.quantity ? Number(params.quantity) : undefined,
      comments: params.comments,
      usernames: params.usernames,
      username: params.username,
      answerNumber: params.answer_number,
      groups: params.groups,
      min: params.min ? Number(params.min) : undefined,
      max: params.max ? Number(params.max) : undefined,
      posts: params.posts ? Number(params.posts) : undefined,
      oldPosts: params.old_posts ? Number(params.old_posts) : undefined,
      delay: params.delay ? Number(params.delay) : undefined,
      expiry: params.expiry,
      runs: params.runs ? Number(params.runs) : undefined,
      interval: params.interval ? Number(params.interval) : undefined,
    });
    if (!result.ok) return { error: orderError(result.error) };
    return { order: result.number, balance: money(result.balancePence), currency: "GBP" };
  }

  if (action === "status" || action === "orders") {
    if (action === "orders" || !params.order && !params.orders) {
      const orders = await prisma.order.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { service: true },
      });
      return orders.map((order) => ({
        order: order.number,
        service: order.service.providerServiceId,
        name: serviceDisplay(order.service).name,
        link: order.link,
        quantity: order.quantity,
        charge: (order.chargePence / 100).toFixed(5),
        start_count: order.startCount ?? "0",
        status: order.status,
        remains: order.remains ?? "0",
        currency: "GBP",
      }));
    }
    if (params.orders) {
      const numbers = params.orders
        .split(",")
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isInteger(value))
        .slice(0, 100);
      const orders = await prisma.order.findMany({ where: { userId: user.id, number: { in: numbers } } });
      const byNumber = new Map(orders.map((order) => [order.number, order]));
      const body: Record<string, unknown> = {};
      for (const number of numbers) {
        const order = byNumber.get(number);
        body[String(number)] = order
          ? {
              charge: (order.chargePence / 100).toFixed(5),
              start_count: order.startCount ?? "0",
              status: order.status,
              remains: order.remains ?? "0",
              currency: "GBP",
            }
          : { error: "Incorrect order ID" };
      }
      return body;
    }
    const number = Number(params.order);
    const order = await prisma.order.findFirst({ where: { userId: user.id, number } });
    if (!order) return { error: "Incorrect order ID" };
    return {
      charge: (order.chargePence / 100).toFixed(5),
      start_count: order.startCount ?? "0",
      status: order.status,
      remains: order.remains ?? "0",
      currency: "GBP",
    };
  }

  if (action === "refill") {
    const number = Number(params.order);
    try {
      const result = await requestRefill(user.id, number);
      if (!result.ok) return { error: "Refill is not available" };
      const refill = await prisma.refill.findFirst({ where: { order: { number, userId: user.id } }, orderBy: { createdAt: "desc" } });
      return { refill: refill?.providerRefillId ?? "1" };
    } catch {
      return { error: "Refill is not available" };
    }
  }

  if (action === "refill_status") {
    const status = await refillStatus(user.id, String(params.refill ?? ""));
    if (!status) return { error: "Refill is not available" };
    return status;
  }

  if (action === "cancel") {
    const numbers = (params.orders ?? params.order ?? "")
      .split(",")
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isInteger(value))
      .slice(0, 100);
    const results = [];
    for (const number of numbers) {
      try {
        const result = await requestCancel(user.id, number);
        results.push({ order: number, cancel: result.ok ? 1 : { error: "Incorrect order ID" } });
      } catch {
        results.push({ order: number, cancel: { error: "Incorrect order ID" } });
      }
    }
    return results;
  }

  if (action === "payment_methods") {
    const methods = await prisma.paymentMethod.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } });
    return methods.map((method) => ({
      id: method.id,
      name: method.name,
      instructions: method.instructions,
      min: money(method.minPence),
      max: money(method.maxPence),
      fee_fixed: money(method.feeFixedPence),
      fee_percent: method.feeVariableBps / 100,
      currency: "GBP",
    }));
  }

  if (action === "topup") {
    const method = await prisma.paymentMethod.findFirst({
      where: { enabled: true, OR: [{ id: params.method ?? "" }, { name: params.method ?? "" }] },
    });
    if (!method) return { error: "Payment method not found" };
    const amount = parsePoundsToPence(params.amount ?? "");
    const reference = (params.reference ?? "").trim();
    if (amount == null || amount < method.minPence || amount > method.maxPence) return { error: "Amount is out of range" };
    if (reference.length < 2 || reference.length > 120) return { error: "Add the payment reference" };
    const feePence = depositFeePence(amount, method.feeFixedPence, method.feeVariableBps);
    const topUp = await prisma.topUp.create({
      data: { userId: user.id, methodId: method.id, amountPence: amount, feePence, reference },
    });
    return { topup: topUp.id, status: "pending", amount: money(amount), fee: money(feePence), payable: money(amount + feePence), currency: "GBP" };
  }

  if (action === "referrals") {
    const [settings, invited, earned] = await Promise.all([
      getSettings(),
      prisma.user.count({ where: { referredById: user.id } }),
      prisma.ledgerEntry.aggregate({ where: { userId: user.id, reason: "referral" }, _sum: { amountPence: true } }),
    ]);
    return {
      enabled: settings.referralEnabled,
      percent: settings.referralBps / 100,
      code: user.referralCode,
      link: `${origin}/sign-up?ref=${user.referralCode}`,
      invited,
      earned: money(earned._sum.amountPence ?? 0),
      currency: "GBP",
    };
  }

  if (action === "tickets") {
    const tickets = await prisma.ticket.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    return tickets.map((ticket) => ({
      id: ticket.id,
      subject: ticket.subject,
      status: ticket.status,
      messages: ticket.messages.map((message) => ({ body: message.body, at: message.createdAt.toISOString() })),
    }));
  }

  if (action === "ticket") {
    const subject = (params.subject ?? "").trim();
    const body = (params.message ?? params.body ?? "").trim();
    if (subject.length < 3 || subject.length > 120 || body.length < 2 || body.length > 4000) return { error: "Add a subject and a message" };
    const ticket = await prisma.ticket.create({
      data: { userId: user.id, subject, messages: { create: { authorId: user.id, body } } },
    });
    return { ticket: ticket.id, status: "open" };
  }

  if (action === "ticket_reply") {
    const body = (params.message ?? params.body ?? "").trim();
    const ticket = await prisma.ticket.findFirst({ where: { id: params.ticket ?? "", userId: user.id } });
    if (!ticket || ticket.status === "closed" || body.length < 1 || body.length > 4000) return { error: "That ticket isn't open" };
    await prisma.ticketMessage.create({ data: { ticketId: ticket.id, authorId: user.id, body } });
    await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "open" } });
    return { ticket: ticket.id, status: "open" };
  }

  return { error: "Incorrect action" };
}
