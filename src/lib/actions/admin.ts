"use server";

import { revalidatePath } from "next/cache";
import { invalidateContent } from "@/lib/content";
import { invalidatePaymentMethods } from "@/lib/payment-methods";
import { invalidateSettings } from "@/lib/settings";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "../auth";
import { audit } from "../audit";
import { prisma } from "../db";
import { parseFxMicros, parsePercentToBps, parsePoundsToPence } from "../format";
import { requestCancel, requestRefill, syncOrders } from "../orders";
import { testPaypalCredentials } from "../paypal";
import { removeRewardClaim, setNextRewardDay } from "../rewards";
import { syncServices } from "../services";
import { createPasswordResetToken, passwordResetUrl, randomPassword, setUserPassword } from "../password-reset";
import { canStaffManageTarget, encodeRoles, hasRole, isStaff, parseRoles } from "../roles";
import { getRealUser, requireOwner, requireStaff } from "../session";

export type AdminState = { error?: string; notice?: string; password?: string; link?: string };

function canManagePassword(staffRole: string, targetRole: string) {
  return canStaffManageTarget(staffRole, targetRole);
}

export async function syncServicesAction() {
  const owner = await requireStaff();
  try {
    const count = await syncServices();
    await audit(owner.id, "services.sync", "services", String(count));
    revalidatePath("/admin/services");
    revalidatePath("/services");
  } catch {
    return;
  }
}

export async function updateServiceAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const platform = String(formData.get("platform") ?? "").trim().slice(0, 40);
  const offering = String(formData.get("offering") ?? "").trim().slice(0, 60);
  const description = String(formData.get("description") ?? "").trim().slice(0, 500);
  const enabled = formData.get("enabled") === "on";
  const featured = formData.get("featured") === "on";
  const sortRaw = Number(formData.get("featuredSort") ?? 0);
  const featuredSort = Number.isInteger(sortRaw) && sortRaw >= 0 && sortRaw <= 10_000 ? sortRaw : 0;
  const rateRaw = String(formData.get("rate") ?? "").trim();
  const rate = rateRaw ? parsePoundsToPence(rateRaw) : null;
  if (rateRaw && rate == null) return;
  const categoryLabel = String(formData.get("categoryLabel") ?? "").trim().slice(0, 120);
  const current = await prisma.service.findUnique({ where: { id } });
  if (!current) return;
  if (categoryLabel) {
    if (categoryLabel === current.providerCategory) {
      await prisma.categoryOverride.deleteMany({ where: { providerName: current.providerCategory } });
    } else {
      await prisma.categoryOverride.upsert({
        where: { providerName: current.providerCategory },
        create: { providerName: current.providerCategory, displayName: categoryLabel },
        update: { displayName: categoryLabel },
      });
    }
  }
  await prisma.service.update({
    where: { id },
    data: {
      nameOverride: name || null,
      platformOverride: platform || null,
      offeringOverride: offering || null,
      description,
      enabled,
      featured,
      featuredSort,
      rateOverridePence: rate,
    },
  });
  await audit(owner.id, "service.update", id);
  revalidatePath("/admin/services");
  revalidatePath("/services");
  revalidatePath("/new-order");
}

export async function renameCategoryAction(formData: FormData) {
  const owner = await requireStaff();
  const providerName = String(formData.get("providerName") ?? "").trim();
  const displayName = String(formData.get("displayName") ?? "").trim();
  if (!providerName || !displayName) return;
  await prisma.categoryOverride.upsert({
    where: { providerName },
    create: { providerName, displayName },
    update: { displayName },
  });
  await audit(owner.id, "category.rename", providerName, displayName);
  revalidatePath("/services");
}

export async function refundOrderAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const order = await prisma.order.findUnique({ where: { id } });
  const reason = String(formData.get("reason") ?? "").trim();
  if (!order || order.status === "Refunded" || order.status === "Failed" || reason.length < 2 || reason.length > 240) return;
  await prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({ where: { id } });
    if (!current || current.status === "Refunded" || current.status === "Failed") return;
    const claimed = await tx.order.updateMany({
      where: { id, status: current.status },
      data: { status: "Refunded", providerError: null },
    });
    if (claimed.count !== 1) return;
    await tx.user.update({ where: { id: current.userId }, data: { balancePence: { increment: current.chargePence } } });
    await tx.ledgerEntry.create({
      data: { userId: current.userId, amountPence: current.chargePence, reason: "refund", refType: "order", refId: id, note: reason },
    });
  });
  await audit(owner.id, "order.refund", id);
  revalidatePath("/admin/orders");
  revalidatePath("/orders");
  if (order) {
    revalidatePath(`/admin/customers/${order.userId}`);
    revalidatePath(`/admin/orders/${order.id}`);
  }
}

function adminReturn(value: string) {
  if (!value.startsWith("/admin") || value.startsWith("//") || /[\s\\]/.test(value)) return "";
  return value.slice(0, 300);
}

export async function customerOrderAction(formData: FormData) {
  await requireStaff();
  const id = String(formData.get("id") ?? "");
  const intent = String(formData.get("intent") ?? "");
  const order = await prisma.order.findUnique({ where: { id }, include: { service: true } });
  if (!order) return;
  if (intent === "refund") {
    await refundOrderAction(formData);
    return;
  }
  if (intent === "refill") await requestRefill(order.userId, order.number, true);
  if (intent === "cancel") await requestCancel(order.userId, order.number, true);
  revalidatePath(`/admin/customers/${order.userId}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${order.id}`);
  revalidatePath("/orders");
}

export async function setServiceEnabledAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const enabled = String(formData.get("enabled") ?? "") === "1";
  await prisma.service.update({ where: { id }, data: { enabled } });
  await audit(owner.id, enabled ? "service.enable" : "service.disable", id);
  revalidatePath("/admin/services");
  revalidatePath("/services");
  revalidatePath("/new-order");
}

export async function setServiceFeaturedAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const featured = String(formData.get("featured") ?? "") === "1";
  const current = await prisma.service.findUnique({
    where: { id },
    select: { id: true, featured: true, featuredSort: true, providerName: true, nameOverride: true, platformOverride: true, offeringOverride: true },
  });
  if (!current) return;
  let featuredSort = current.featuredSort;
  if (featured && !current.featured) {
    const last = await prisma.service.aggregate({ where: { featured: true }, _max: { featuredSort: true } });
    featuredSort = (last._max.featuredSort ?? -1) + 1;
  }
  const needsNames = featured && (!current.nameOverride || !current.platformOverride || !current.offeringOverride);
  const copy = needsNames ? (await import("../catalogue-name")).catalogueCopy(current.providerName) : null;
  await prisma.service.update({
    where: { id },
    data: {
      featured,
      featuredSort,
      ...(copy
        ? {
            nameOverride: current.nameOverride || copy.name,
            platformOverride: current.platformOverride || copy.platform,
            offeringOverride: current.offeringOverride || copy.offering,
          }
        : {}),
    },
  });
  await audit(owner.id, featured ? "service.feature" : "service.unfeature", id);
  revalidatePath("/admin/services");
  revalidatePath("/services");
  revalidatePath("/new-order");
}

export async function refreshOrdersAction() {
  await requireStaff();
  await syncOrders({});
  revalidatePath("/admin/orders");
  revalidatePath("/orders");
}

export async function adjustBalanceAction(_state: { ok?: boolean } | null, formData: FormData) {
  const owner = await requireStaff();
  const userId = String(formData.get("userId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const raw = String(formData.get("amount") ?? "").trim().replace(/£/g, "").replace(/,/g, "");
  const negative = raw.startsWith("-");
  const amount = parsePoundsToPence(raw.replace(/^[+-]/, ""));
  if (!reason || reason.length > 240 || amount == null || amount === 0 || !userId) return { ok: false };
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!target || (parseRoles(target.role).some((role) => role !== "customer") && !hasRole(owner.role, "owner")) || (hasRole(target.role, "owner") && userId !== owner.id)) return { ok: false };
  const delta = negative ? -amount : amount;
  const updated = await prisma.user.updateMany({
    where: { id: userId, ...(delta < 0 ? { balancePence: { gte: amount } } : {}) },
    data: { balancePence: { increment: delta } },
  });
  if (updated.count !== 1) return { ok: false };
  await prisma.ledgerEntry.create({
    data: { userId, amountPence: delta, reason: "adjustment", note: reason, refType: "admin", refId: owner.id },
  });
  await audit(owner.id, "balance.adjust", userId, `${delta}:${reason}`);
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${userId}`);
  return { ok: true };
}

export async function removeRewardClaimAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const claim = await prisma.rewardClaim.findUnique({ where: { id } });
  if (!claim) return;
  await removeRewardClaim(id);
  await audit(owner.id, "reward.remove", claim.userId, claim.day);
  revalidatePath(`/admin/customers/${claim.userId}`);
  revalidatePath("/dashboard");
}

export async function setRewardDayAction(formData: FormData) {
  const owner = await requireStaff();
  const userId = String(formData.get("userId") ?? "");
  const day = Number(formData.get("day") ?? "");
  await setNextRewardDay(userId, day);
  await audit(owner.id, "reward.day", userId, String(day));
  revalidatePath(`/admin/customers/${userId}`);
  revalidatePath("/dashboard");
}

export async function adminResetPasswordAction(_state: AdminState, formData: FormData): Promise<AdminState> {
  const staff = await requireStaff();
  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId === staff.id) return { error: "That change was not applied." };
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, name: true } });
  if (!target || !canManagePassword(staff.role, target.role)) return { error: "That change was not applied." };
  const password = randomPassword();
  await setUserPassword(target.id, password);
  await audit(staff.id, "user.passwordReset", target.id, target.name);
  revalidatePath(`/admin/customers/${target.id}`);
  return { notice: "password", password };
}

export async function adminPasswordResetLinkAction(_state: AdminState, formData: FormData): Promise<AdminState> {
  const staff = await requireStaff();
  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId === staff.id) return { error: "That change was not applied." };
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, name: true } });
  if (!target || !canManagePassword(staff.role, target.role)) return { error: "That change was not applied." };
  const token = await createPasswordResetToken(target.id);
  await audit(staff.id, "user.passwordLink", target.id, target.name);
  revalidatePath(`/admin/customers/${target.id}`);
  return { notice: "link", link: passwordResetUrl(token) };
}

export async function impersonateAction(formData: FormData) {
  const owner = await requireStaff();
  const userId = String(formData.get("userId") ?? "");
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.banned || target.id === owner.id || isStaff(target.role) || hasRole(target.role, "owner")) return;
  const jar = await cookies();
  const back = adminReturn(String(formData.get("return") ?? "")) || `/admin/customers/${target.id}`;
  jar.set("fx_view", target.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  jar.set("fx_return", back, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 8 });
  await audit(owner.id, "user.impersonate", target.id);
  redirect("/dashboard");
}

export async function stopImpersonatingAction() {
  const real = await getRealUser();
  if (!real || !isStaff(real.role)) redirect("/sign-in");
  const jar = await cookies();
  const back = adminReturn(jar.get("fx_return")?.value ?? "") || "/admin/customers";
  jar.delete("fx_view");
  jar.delete("fx_return");
  redirect(back);
}

export async function setUserAccessAction(formData: FormData) {
  const owner = await requireStaff();
  const field = String(formData.get("field") ?? "");
  const value = String(formData.get("value") ?? "") === "1";
  if (field !== "banned" && field !== "disabled") return;
  const ids = [...formData.getAll("userIds"), formData.get("userId")]
    .map((item) => String(item ?? ""))
    .filter((id) => id && id !== owner.id);
  if (ids.length === 0) return;
  const targets = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, role: true } });
  const allowed = targets.filter((target) => canStaffManageTarget(owner.role, target.role)).map((target) => target.id);
  if (allowed.length === 0) return;
  await prisma.user.updateMany({ where: { id: { in: allowed } }, data: { [field]: value } });
  const { syncDiscordRolesForUser } = await import("../discord-roles");
  for (const userId of allowed) {
    await syncDiscordRolesForUser(userId).catch(() => undefined);
    await audit(owner.id, value ? `user.${field}` : `user.un${field}`, userId);
    revalidatePath(`/admin/customers/${userId}`);
  }
  revalidatePath("/admin/customers");
}

export async function setUserRoleAction(_state: { error?: string } | null, formData: FormData): Promise<{ error?: string }> {
  const staff = await requireStaff();
  const userId = String(formData.get("userId") ?? "");
  const requested = formData
    .getAll("roles")
    .map((item) => String(item ?? "").trim().toLowerCase())
    .filter(Boolean);
  const legacy = String(formData.get("role") ?? "").trim().toLowerCase();
  const picked = requested.length > 0 ? requested : legacy ? [legacy] : [];
  const allowed = hasRole(staff.role, "owner") ? ["helper", "reseller", "admin"] : ["helper", "reseller"];
  if (picked.some((role) => !allowed.includes(role)) || !userId || userId === staff.id) return { error: "That change was not applied." };
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, twoFactorEnabled: true } });
  if (!target || hasRole(target.role, "owner") || !canStaffManageTarget(staff.role, target.role)) {
    return { error: hasRole(target?.role ?? "", "admin") && !hasRole(staff.role, "owner") ? "Only the owner can change an admin." : "That change was not applied." };
  }
  const next = encodeRoles(picked);
  const addingAdmin = hasRole(next, "admin") && !hasRole(target.role, "admin");
  if (addingAdmin) {
    if (!hasRole(staff.role, "owner")) return { error: "Only the owner can make someone an admin." };
    if (!target.twoFactorEnabled) return { error: "Turn on two-factor authentication on their account first." };
    const code = String(formData.get("code") ?? "").replace(/\s/g, "");
    if (!/^\d{6,8}$/.test(code)) return { error: "Enter your authenticator code." };
    try {
      await auth.api.verifyTOTP({ body: { code }, headers: await headers() });
    } catch {
      return { error: "That authenticator code was not accepted." };
    }
  }
  await prisma.user.update({ where: { id: userId }, data: { role: next } });
  const { syncDiscordRolesForUser } = await import("../discord-roles");
  await syncDiscordRolesForUser(userId).catch(() => undefined);
  await audit(staff.id, `user.role.${next}`, userId);
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${userId}`);
  return {};
}

export async function revokeSessionAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const session = await prisma.session.findUnique({ where: { id }, include: { user: { select: { role: true } } } });
  if (!session || hasRole(session.user.role, "owner") || (!hasRole(owner.role, "owner") && parseRoles(session.user.role).some((role) => role !== "customer"))) return;
  await prisma.session.delete({ where: { id } });
  await audit(owner.id, "session.revoke", session.userId, id);
  revalidatePath(`/admin/customers/${session.userId}`);
}

export async function updateCustomerAction(formData: FormData) {
  const owner = await requireStaff();
  const userId = String(formData.get("userId") ?? "");
  const discount = parsePercentToBps(String(formData.get("discount") ?? "0"), 90);
  if (discount == null || !userId || userId === owner.id) return;
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!target || !canStaffManageTarget(owner.role, target.role)) return;
  const banned = formData.has("banned") ? formData.get("banned") === "on" : undefined;
  await prisma.user.update({ where: { id: userId }, data: { discountBps: discount, ...(banned === undefined ? {} : { banned }) } });
  if (banned !== undefined) {
    const { syncDiscordRolesForUser } = await import("../discord-roles");
    await syncDiscordRolesForUser(userId).catch(() => undefined);
  }
  await audit(owner.id, banned ? "user.ban" : "user.update", userId, String(discount));
  revalidatePath("/admin/customers");
}

export async function savePaymentMethodAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const instructions = String(formData.get("instructions") ?? "").trim();
  const min = parsePoundsToPence(String(formData.get("min") ?? ""));
  const max = parsePoundsToPence(String(formData.get("max") ?? ""));
  const fixedRaw = String(formData.get("fixed") ?? "").trim();
  const variableRaw = String(formData.get("variable") ?? "").trim();
  const fixed = fixedRaw ? parsePoundsToPence(fixedRaw) : 0;
  const variable = variableRaw ? parsePercentToBps(variableRaw, 100) : 0;
  const sort = Number(formData.get("sort") ?? 0);
  const posted = String(formData.get("provider") ?? "");
  const clientIdInput = String(formData.get("clientId") ?? "").trim().slice(0, 160);
  const secretInput = String(formData.get("clientSecret") ?? "").trim().slice(0, 200);
  const existing = id ? await prisma.paymentMethod.findUnique({ where: { id } }) : null;
  // PayPal fields only render for that type. If they are in the form, the method is PayPal
  // even when a select would otherwise submit its first option.
  const provider =
    posted === "paypal" || clientIdInput
      ? "paypal"
      : existing?.provider === "legacy"
        ? "legacy"
        : "manual";
  const clientId = provider === "paypal" ? clientIdInput || existing?.clientId || "" : "";
  const clientSecret = provider === "paypal" ? secretInput || existing?.clientSecret || "" : "";
  const note = instructions || (provider === "paypal" ? "Pay with PayPal. The amount is added to your balance after PayPal confirms it." : "");
  if (!name || !note || min == null || max == null || min < 1 || min > max || fixed == null || variable == null || !Number.isInteger(sort)) return;
  if (provider === "paypal" && (!clientId || !clientSecret)) return;
  const data = {
    name: name.slice(0, 80),
    instructions: note.slice(0, 2000),
    provider,
    clientId,
    clientSecret,
    sandbox: formData.get("sandbox") === "on",
    minPence: min,
    maxPence: max,
    feeFixedPence: fixed,
    feeVariableBps: variable,
    enabled: formData.get("enabled") === "on",
    sortOrder: sort,
  };
  if (id) await prisma.paymentMethod.update({ where: { id }, data });
  else await prisma.paymentMethod.create({ data });
  await audit(owner.id, "paymentMethod.save", id || "new", name);
  invalidatePaymentMethods();
  revalidatePath("/admin/payments");
  revalidatePath("/admin/payments/methods");
  revalidatePath("/funds");
}

export async function testPaypalAction(_state: { error?: string; notice?: string }, formData: FormData): Promise<{ error?: string; notice?: string }> {
  await requireStaff();
  const id = String(formData.get("id") ?? "");
  const method = id ? await prisma.paymentMethod.findUnique({ where: { id } }) : null;
  const clientId = String(formData.get("clientId") ?? method?.clientId ?? "").trim();
  const secretInput = String(formData.get("clientSecret") ?? "").trim();
  const clientSecret = secretInput || method?.clientSecret || "";
  if (!clientId || !clientSecret) return { error: "Add the client ID and secret first." };
  const result = await testPaypalCredentials({ clientId, clientSecret, sandbox: formData.get("sandbox") === "on" || Boolean(method?.sandbox) });
  if ("error" in result) return { error: result.error };
  return { notice: result.sandbox ? "PayPal accepted these sandbox keys." : "PayPal accepted these live keys." };
}

export async function reorderPaymentMethodsAction(ids: string[]) {
  const owner = await requireStaff();
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100) return;
  if (ids.some((id) => typeof id !== "string" || !/^[\w-]+$/.test(id))) return;
  const existing = await prisma.paymentMethod.findMany({ select: { id: true }, orderBy: { sortOrder: "asc" } });
  const known = new Set(existing.map((method) => method.id));
  const ordered = ids.filter((id, index) => known.has(id) && ids.indexOf(id) === index);
  const rest = existing.map((method) => method.id).filter((id) => !ordered.includes(id));
  const finalIds = [...ordered, ...rest];
  await prisma.$transaction(finalIds.map((id, index) => prisma.paymentMethod.update({ where: { id }, data: { sortOrder: index } })));
  await audit(owner.id, "paymentMethod.reorder", finalIds[0] ?? "", String(finalIds.length));
  invalidatePaymentMethods();
  revalidatePath("/admin/payments");
  revalidatePath("/admin/payments/methods");
  revalidatePath("/funds");
}

export async function setPaymentMethodEnabledAction(formData: FormData) {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const enabled = formData.get("enabled") === "1";
  const method = await prisma.paymentMethod.findUnique({ where: { id } });
  if (!method) return;
  await prisma.paymentMethod.update({ where: { id }, data: { enabled } });
  await audit(owner.id, enabled ? "paymentMethod.enable" : "paymentMethod.disable", id, method.name);
  invalidatePaymentMethods();
  revalidatePath("/admin/payments");
  revalidatePath("/admin/payments/methods");
  revalidatePath("/funds");
}

export async function deletePaymentMethodAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const owner = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const method = await prisma.paymentMethod.findUnique({ where: { id } });
  if (!method) return {};
  const used = await prisma.topUp.count({ where: { methodId: id } });
  if (used > 0) return { error: "This method has payments, so it stays on record. Turn it off instead." };
  await prisma.paymentMethod.delete({ where: { id } });
  await audit(owner.id, "paymentMethod.delete", id, method.name);
  invalidatePaymentMethods();
  revalidatePath("/admin/payments");
  revalidatePath("/admin/payments/methods");
  revalidatePath("/funds");
  return {};
}

export async function saveSettingsAction(_state: AdminState, formData: FormData): Promise<AdminState> {
  const owner = await requireOwner();
  const fx = parseFxMicros(String(formData.get("fx") ?? ""));
  const markup = parsePercentToBps(String(formData.get("markup") ?? ""), 1000);
  const referral = parsePercentToBps(String(formData.get("referral") ?? ""), 50);
  const supportEmail = String(formData.get("supportEmail") ?? "").trim();
  const welcome = parsePoundsToPence(String(formData.get("rewardWelcome") ?? "0"));
  const cap = parsePoundsToPence(String(formData.get("rewardCap") ?? "0"));
  const ladder = Array.from({ length: 7 }, (_, index) => parsePoundsToPence(String(formData.get(`rewardDay${index + 1}`) ?? "")));
  if (fx == null || markup == null || referral == null || welcome == null || cap == null || ladder.some((amount) => amount == null)) return { error: "invalid" };
  if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) return { error: "invalid" };
  await prisma.setting.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      supportEmail,
      registrationOpen: formData.get("registrationOpen") === "on",
      maintenance: formData.get("maintenance") === "on",
      ordersOpen: formData.get("ordersOpen") === "on",
      maintenanceMessage: String(formData.get("maintenanceMessage") ?? "").slice(0, 240),
      usdToGbpMicros: fx,
      markupBps: markup,
      referralEnabled: formData.get("referralEnabled") === "on",
      referralBps: referral,
      rewardsEnabled: formData.get("rewardsEnabled") === "on",
      rewardWelcomePence: welcome,
      rewardMonthlyCapPence: cap,
      rewardLadder: (ladder as number[]).join(","),
    },
    update: {
      supportEmail,
      registrationOpen: formData.get("registrationOpen") === "on",
      maintenance: formData.get("maintenance") === "on",
      ordersOpen: formData.get("ordersOpen") === "on",
      maintenanceMessage: String(formData.get("maintenanceMessage") ?? "").slice(0, 240),
      usdToGbpMicros: fx,
      markupBps: markup,
      referralEnabled: formData.get("referralEnabled") === "on",
      referralBps: referral,
      rewardsEnabled: formData.get("rewardsEnabled") === "on",
      rewardWelcomePence: welcome,
      rewardMonthlyCapPence: cap,
      rewardLadder: (ladder as number[]).join(","),
    },
  });
  await audit(owner.id, "settings.update", "settings");
  invalidateSettings();
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/services");
  revalidatePath("/new-order");
  revalidatePath("/admin/services");
  return { notice: "saved" };
}

function faqFromText(value: string) {
  const blocks = value
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  const pairs = blocks.flatMap((block) => {
    const [question, ...rest] = block.split("\n");
    const answer = rest.join("\n").trim();
    if (!question?.trim() || !answer) return [];
    return [{ q: question.trim().slice(0, 200), a: answer.slice(0, 1000) }];
  });
  return JSON.stringify(pairs);
}

export async function saveContentAction(_state: AdminState, formData: FormData): Promise<AdminState> {
  const owner = await requireOwner();
  const entries: [string, string][] = [
    ["announcement", String(formData.get("announcement") ?? "").slice(0, 240)],
    ["heroTitle", String(formData.get("heroTitle") ?? "").trim().slice(0, 120)],
    ["heroBody", String(formData.get("heroBody") ?? "").trim().slice(0, 400)],
    ["faq", faqFromText(String(formData.get("faq") ?? ""))],
    ["terms", String(formData.get("terms") ?? "").slice(0, 8000)],
    ["privacy", String(formData.get("privacy") ?? "").slice(0, 8000)],
  ];
  if (!entries[1][1] || !entries[2][1]) return { error: "invalid" };
  await prisma.$transaction(
    entries.map(([key, value]) => prisma.contentBlock.upsert({ where: { key }, create: { key, value }, update: { value } })),
  );
  await audit(owner.id, "content.update", "content");
  invalidateContent();
  revalidatePath("/");
  revalidatePath("/admin/content");
  return { notice: "saved" };
}
