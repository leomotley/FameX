"use server";

import { revalidatePath } from "next/cache";
import { placeOrder, requestCancel, requestRefill, type OrderInput } from "../orders";
import { isStaff } from "../roles";
import { requireUser } from "../session";
import { prisma } from "../db";
import { loyaltyFor } from "../loyalty";
import { chargeForQuantity, listRatePence } from "../money";
import { isHttpLink } from "../order-kind";
import { featuredService } from "../catalogue-name";
import { getSettings } from "../settings";

export type OrderState = { error?: string; notice?: string; balancePence?: number; number?: number };

function numberOrUndefined(value: FormDataEntryValue | null) {
  if (value == null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : undefined;
}

function inputFromForm(userId: string, formData: FormData): OrderInput {
  return {
    userId,
    serviceId: String(formData.get("serviceId") ?? ""),
    idempotencyKey: String(formData.get("idempotencyKey") ?? ""),
    link: String(formData.get("link") ?? ""),
    quantity: numberOrUndefined(formData.get("quantity")),
    comments: String(formData.get("comments") ?? ""),
    usernames: String(formData.get("usernames") ?? ""),
    username: String(formData.get("username") ?? ""),
    answerNumber: String(formData.get("answerNumber") ?? ""),
    groups: String(formData.get("groups") ?? ""),
    min: numberOrUndefined(formData.get("min")),
    max: numberOrUndefined(formData.get("max")),
    posts: numberOrUndefined(formData.get("posts")),
    oldPosts: numberOrUndefined(formData.get("oldPosts")),
    delay: numberOrUndefined(formData.get("delay")),
    expiry: String(formData.get("expiry") ?? "") || undefined,
    runs: numberOrUndefined(formData.get("runs")),
    interval: numberOrUndefined(formData.get("interval")),
  };
}

export async function placeOrderAction(_state: OrderState, formData: FormData): Promise<OrderState> {
  const user = await requireUser();
  const result = await placeOrder(inputFromForm(user.id, formData));
  if (!result.ok) return { error: result.error };
  revalidatePath("/orders");
  revalidatePath("/dashboard");
  revalidatePath("/new-order");
  return { notice: "placed", balancePence: result.balancePence, number: result.number };
}

export async function refillAction(number: number) {
  const user = await requireUser();
  try {
    await requestRefill(user.id, number, isStaff(user.role));
    revalidatePath("/orders");
  } catch {
    return;
  }
}

export async function cancelAction(number: number) {
  const user = await requireUser();
  const result = await requestCancel(user.id, number, isStaff(user.role)).catch(() => ({ ok: false as const }));
  revalidatePath("/orders");
  revalidatePath("/dashboard");
  revalidatePath("/admin/orders");
  return result;
}

export type MassState = { lines?: { ok: boolean; text: string }[]; error?: string };

export async function massOrderAction(_state: MassState, formData: FormData): Promise<MassState> {
  const user = await requireUser();
  const preview = formData.get("intent") !== "place";
  const batch = String(formData.get("batch") ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
  if (!preview && batch.length < 8) return { error: "invalid" };
  const raw = String(formData.get("lines") ?? "");
  const rows = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 50);

  const loyalty = await loyaltyFor(user.id);
  const results: { ok: boolean; text: string }[] = [];
  for (const [index, line] of rows.entries()) {
    const parts = line.split("|").map((part) => part.trim());
    const serviceNumber = Number(parts[0]);
    const link = parts[1] ?? "";
    const quantity = Number(parts[2]);
    const label = String(index + 1);
    if (!Number.isInteger(serviceNumber) || !isHttpLink(link) || !Number.isInteger(quantity)) {
      results.push({ ok: false, text: `${label}|invalid` });
      continue;
    }
    const service = featuredService(serviceNumber) ? await prisma.service.findFirst({ where: { providerServiceId: serviceNumber, enabled: true, available: true } }) : null;
    if (!service) {
      results.push({ ok: false, text: `${label}|unavailable` });
      continue;
    }
    if (preview) {
      const settings = await getSettings();
      const charge = chargeForQuantity(quantity, listRatePence(service, settings, loyalty.appliedBps));
      results.push({ ok: true, text: `${label}|preview|${charge}` });
      continue;
    }
    const placed = await placeOrder({
      userId: user.id,
      serviceId: service.id,
      link,
      quantity,
      idempotencyKey: `m${batch}_${index}_${Buffer.from(line).toString("base64url").slice(0, 24)}`.slice(0, 80),
    });
    if (!placed.ok) {
      results.push({ ok: false, text: `${label}|${placed.error}` });
      if (placed.error === "insufficient") break;
      continue;
    }
    results.push({ ok: true, text: `${label}|${placed.number}` });
  }
  revalidatePath("/orders");
  return { lines: results };
}
