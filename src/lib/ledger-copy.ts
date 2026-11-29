import { catalogueCopy } from "./catalogue-name";
import { prisma } from "./db";

type Entry = { id: string; amountPence: number; reason: string; note: string; refType: string | null; refId: string | null; createdAt: Date };

export type LedgerView = Entry & { title: string; detail: string; href?: string };

export async function ledgerViews(entries: Entry[], audience: "admin" | "customer"): Promise<LedgerView[]> {
  const orderIds = entries.filter((entry) => entry.refType === "order" && entry.refId).map((entry) => entry.refId as string);
  const topUpIds = entries.filter((entry) => entry.refType === "topup" && entry.refId).map((entry) => entry.refId as string);
  const [orders, topUps] = await Promise.all([
    orderIds.length ? prisma.order.findMany({ where: { id: { in: orderIds } }, include: { service: true } }) : [],
    topUpIds.length ? prisma.topUp.findMany({ where: { id: { in: topUpIds } }, include: { method: true } }) : [],
  ]);
  const orderById = new Map(orders.map((order) => [order.id, order]));
  const topUpById = new Map(topUps.map((topUp) => [topUp.id, topUp]));
  return entries.map((entry) => {
    const order = entry.refType === "order" && entry.refId ? orderById.get(entry.refId) : undefined;
    const topUp = entry.refType === "topup" && entry.refId ? topUpById.get(entry.refId) : undefined;
    const service = order ? catalogueCopy(order.service.nameOverride || order.service.providerName).name : "";
    const serviceId = order ? `#${order.service.providerServiceId}` : "";
    const orderHref = order ? (audience === "admin" ? `/admin/orders/${order.id}` : `/orders?order=${order.number}`) : undefined;
    const topUpHref = topUp && audience === "admin" ? `/admin/payments/${topUp.id}` : undefined;
    if (entry.reason === "order" && order) return { ...entry, title: `Order ${order.number}`, detail: `${service} · ${serviceId}`, href: orderHref };
    if (entry.reason === "refund") {
      const what = entry.note === "Order cancelled" ? "cancelled" : entry.note === "Order rejected" ? "rejected" : "refunded";
      const canned = entry.note === "Order cancelled" || entry.note === "Order rejected" || entry.note === "Refunded by admin" || entry.note === "";
      const detail = order ? (canned ? `${service} · ${serviceId}` : `${service} · ${serviceId} · ${entry.note}`) : entry.note;
      return { ...entry, title: order ? `Refund · order ${order.number} ${what}` : "Refund", detail, href: orderHref };
    }
    if (entry.reason === "adjustment" && entry.note.startsWith("Reward removed")) {
      const rest = entry.note.replace(/^Reward removed,?\s*/, "");
      return { ...entry, title: "Reward removed", detail: rest || "Daily claim taken off the balance" };
    }
    if (entry.reason === "adjustment") return { ...entry, title: "Balance change", detail: entry.note };
    if (entry.reason === "reward" && entry.note === "welcome") return { ...entry, title: "Welcome credit", detail: "Added when the account was created" };
    if (entry.reason === "reward") return { ...entry, title: "Daily reward", detail: entry.note };
    if (entry.reason === "topup") return { ...entry, title: topUp ? `Top-up · ${topUp.method.name}` : "Top-up", detail: topUp?.reference ?? "", href: topUpHref };
    if (entry.reason === "referral") return { ...entry, title: "Referral", detail: topUp ? `From a ${topUp.method.name} top-up` : "From an approved top-up", href: topUpHref };
    return { ...entry, title: entry.reason, detail: entry.note };
  });
}
