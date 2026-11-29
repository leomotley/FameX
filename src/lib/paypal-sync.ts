import { prisma } from "./db";
import { settleTopUp } from "./actions/funds";
import { capturePaypalCheckout, paypalCheckoutState } from "./paypal";

const checkoutLifeMs = 3 * 60 * 60 * 1000;

type PaypalTopUp = {
  id: string;
  reference: string;
  status: string;
  createdAt: Date;
  method: { provider: string; clientId: string; clientSecret: string; sandbox: boolean };
};

export async function syncPaypalTopUp(topUp: PaypalTopUp) {
  if (topUp.status !== "pending" || topUp.method.provider !== "paypal") return;
  if (!topUp.method.clientId || !topUp.method.clientSecret) return;
  const expired = Date.now() - topUp.createdAt.getTime() > checkoutLifeMs;
  const orderId = topUp.reference.startsWith("paypal") ? "" : topUp.reference;
  if (!orderId) {
    if (expired) await closePaypal(topUp.id, "The PayPal checkout expired.");
    return;
  }
  const state = await paypalCheckoutState(topUp.method, orderId);
  if (state === "completed") {
    await settleTopUp(topUp.id);
    return;
  }
  if (state === "approved") {
    const captured = await capturePaypalCheckout(topUp.method, orderId);
    if (captured) await settleTopUp(topUp.id);
    else if ((await paypalCheckoutState(topUp.method, orderId)) === "completed") await settleTopUp(topUp.id);
    return;
  }
  if (state === "voided") {
    await closePaypal(topUp.id, "PayPal cancelled this payment.");
    return;
  }
  if (state === "missing") {
    await closePaypal(topUp.id, "PayPal no longer has this checkout.");
    return;
  }
  if (state === "unknown") return;
  if (expired) await closePaypal(topUp.id, "The PayPal checkout expired.");
}

export async function syncPendingPaypalTopUps(userId?: string) {
  const pending = await prisma.topUp.findMany({
    where: { status: "pending", method: { provider: "paypal" }, ...(userId ? { userId } : {}) },
    include: { method: true },
    take: userId ? 10 : 20,
    orderBy: { createdAt: "asc" },
  });
  await Promise.all(pending.map((topUp) => syncPaypalTopUp(topUp).catch(() => undefined)));
}

async function closePaypal(id: string, reason: string) {
  await prisma.topUp.updateMany({
    where: { id, status: "pending" },
    data: { status: "rejected", rejectReason: reason, decidedAt: new Date() },
  });
}
