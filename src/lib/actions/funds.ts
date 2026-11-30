"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createPaypalCheckout } from "../paypal";
import { audit } from "../audit";
import { prisma } from "../db";
import { parsePoundsToPence, formatPence } from "../format";
import { depositFeePence } from "../money";
import { getSettings } from "../settings";
import { isStaff } from "../roles";
import { requireStaff, requireUser } from "../session";
import { loyaltyFor, noteLoyaltyStale } from "../loyalty";
import { invalidatePaymentMethods } from "../payment-methods";
import { notifyUser } from "../discord-notify";
import { syncDiscordRolesForUser } from "../discord-roles";

export type FundState = { error?: string; notice?: string };

export async function requestTopUpAction(_state: FundState, formData: FormData): Promise<FundState> {
  const user = await requireUser();
  const method = await prisma.paymentMethod.findFirst({
    where: { id: String(formData.get("methodId") ?? ""), enabled: true },
  });
  if (!method) return { error: "invalid" };
  const settings = await getSettings();
  if (settings.maintenance && !isStaff(user.role)) return { error: "paused" };
  const amount = parsePoundsToPence(String(formData.get("amount") ?? ""));
  const reference = String(formData.get("reference") ?? "").trim();
  if (amount == null || amount < method.minPence || amount > method.maxPence) return { error: "amount" };
  if (reference.length < 2 || reference.length > 120) return { error: "reference" };
  const feePence = depositFeePence(amount, method.feeFixedPence, method.feeVariableBps);
  await prisma.topUp.create({
    data: { userId: user.id, methodId: method.id, amountPence: amount, feePence, reference },
  });
  revalidatePath("/funds");
  revalidatePath("/admin/payments");
  return { notice: "sent" };
}

export async function decideTopUpAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const topUp = await prisma.topUp.findUnique({ where: { id }, include: { user: true, method: true } });
  if (!topUp || topUp.status !== "pending" || topUp.method.provider === "paypal") return;

  if (decision === "reject") {
    if (reason.length < 2) return;
    await prisma.topUp.update({
      where: { id },
      data: { status: "rejected", rejectReason: reason.slice(0, 240), decidedAt: new Date() },
    });
    await audit(owner.id, "topup.reject", id, reason.slice(0, 240));
    revalidatePath("/admin/payments");
    revalidatePath(`/admin/payments/${id}`);
    revalidatePath("/funds");
    return;
  }

  await settleTopUp(id);
  await audit(owner.id, "topup.approve", id, String(topUp.amountPence));
  revalidatePath("/admin/payments");
  revalidatePath(`/admin/payments/${id}`);
  revalidatePath("/funds");
  revalidatePath("/referrals");
}

export async function reopenTopUpAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const topUp = await prisma.topUp.findUnique({ where: { id }, include: { method: true } });
  if (!topUp || topUp.status !== "rejected") return;
  await prisma.topUp.update({
    where: { id },
    data: { status: "pending", rejectReason: null, decidedAt: null },
  });
  await audit(owner.id, "topup.reopen", id);
  revalidatePath("/admin/payments");
  revalidatePath(`/admin/payments/${id}`);
  revalidatePath("/funds");
}

export async function settleTopUp(id: string) {
  const settings = await getSettings();
  const userId = await prisma.$transaction(async (tx) => {
    const current = await tx.topUp.findUnique({ where: { id } });
    if (!current || current.status !== "pending") return null;
    const claimed = await tx.topUp.updateMany({ where: { id, status: "pending" }, data: { status: "approved", decidedAt: new Date() } });
    if (claimed.count !== 1) return null;
    await tx.user.update({
      where: { id: current.userId },
      data: { balancePence: { increment: current.amountPence }, loyaltyPence: { increment: current.amountPence } },
    });
    await tx.ledgerEntry.create({
      data: { userId: current.userId, amountPence: current.amountPence, reason: "topup", refType: "topup", refId: id },
    });
    const customer = await tx.user.findUnique({ where: { id: current.userId } });
    const referrer = customer?.referredById
      ? await tx.user.findUnique({ where: { id: customer.referredById }, select: { id: true, banned: true, disabled: true } })
      : null;
    if (settings.referralEnabled && referrer && !referrer.banned && !referrer.disabled && settings.referralBps > 0) {
      const commission = Math.round((current.amountPence * settings.referralBps) / 10_000);
      if (commission > 0) {
        await tx.user.update({ where: { id: referrer.id }, data: { balancePence: { increment: commission } } });
        await tx.ledgerEntry.create({
          data: {
            userId: referrer.id,
            amountPence: commission,
            reason: "referral",
            refType: "topup",
            refId: id,
          },
        });
      }
    }
    return current.userId;
  });
  if (userId) {
    noteLoyaltyStale(userId);
    await loyaltyFor(userId).catch(() => undefined);
    await syncDiscordRolesForUser(userId).catch(() => undefined);
    const topUp = await prisma.topUp.findUnique({ where: { id }, select: { amountPence: true, userId: true } });
    if (topUp) notifyUser(topUp.userId, "Top-up approved", `${formatPence(topUp.amountPence)} is on your balance.`);
    const referral = await prisma.ledgerEntry.findFirst({ where: { refType: "topup", refId: id, reason: "referral" }, select: { userId: true, amountPence: true } });
    if (referral) notifyUser(referral.userId, "Referral paid", `${formatPence(referral.amountPence)} from an approved top-up is on your balance.`);
  }
  revalidatePath("/funds");
  revalidatePath("/admin/payments");
  revalidatePath("/referrals");
}

export async function startPaypalAction(_state: FundState, formData: FormData): Promise<FundState> {
  const user = await requireUser();
  const method = await prisma.paymentMethod.findFirst({
    where: { id: String(formData.get("methodId") ?? ""), enabled: true, provider: "paypal" },
  });
  const settings = await getSettings();
  const amount = parsePoundsToPence(String(formData.get("amount") ?? ""));
  if (!method?.clientId || !method.clientSecret) return { error: "paypal", notice: "PayPal is not set up yet. Add the client ID and secret in Admin, under Payments." };
  if (amount == null || amount < method.minPence || amount > method.maxPence) return { error: "amount" };
  if (settings.maintenance && !isStaff(user.role)) return { error: "paused" };
  const feePence = depositFeePence(amount, method.feeFixedPence, method.feeVariableBps);
  const topUp = await prisma.topUp.create({
    data: { userId: user.id, methodId: method.id, amountPence: amount, feePence, reference: "paypal" },
  });
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-host")?.split(",")[0]?.trim() ?? "";
  const host = headerStore.get("host")?.split(",")[0]?.trim() ?? "";
  const referer = headerStore.get("referer") ?? "";
  let refererOrigin = "";
  try {
    if (referer) refererOrigin = new URL(referer).origin;
  } catch {
    refererOrigin = "";
  }
  const publicHost = [forwarded, host].find((item) => item && !item.includes("localhost") && !item.startsWith("127."));
  const proto = (headerStore.get("x-forwarded-proto") ?? "https").split(",")[0].trim();
  const origin = publicHost ? `${proto}://${publicHost}` : refererOrigin || `http://${host || "localhost:3000"}`;
  const checkout = await createPaypalCheckout(
    method,
    ((amount + feePence) / 100).toFixed(2),
    `${origin}/api/paypal/return?topup=${topUp.id}`,
    `${origin}/funds`,
    topUp.id,
  );
  if ("error" in checkout) {
    await prisma.topUp.delete({ where: { id: topUp.id } });
    return { error: "paypal", notice: checkout.error };
  }
  if (checkout.sandbox !== method.sandbox) {
    await prisma.paymentMethod.update({ where: { id: method.id }, data: { sandbox: checkout.sandbox } });
    invalidatePaymentMethods();
  }
  await prisma.topUp.update({ where: { id: topUp.id }, data: { reference: checkout.id } });
  redirect(checkout.approve);
}
