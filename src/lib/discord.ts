import "server-only";
import { createHash, createPublicKey, verify } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { formatCount, formatDateTime, formatPence, parsePoundsToPence } from "./format";
import { levelFor } from "./loyalty-levels";
import { isStaff, roleLabel } from "./roles";
import { audit } from "./audit";
import { chargeForQuantity, listRatePence } from "./money";
import { isHttpLink, orderKind } from "./order-kind";
import { placeOrder } from "./orders";
import { claimReward } from "./rewards";
import { catalogueCopy, featuredService, featuredServiceIds } from "./catalogue-name";
import { recentLinks } from "./services";
import { rateLimit } from "./rate-limit";
import { getSettings } from "./settings";
import { prisma } from "./db";
import { loyaltyFor } from "./loyalty";
import { closeDiscordTicket, deleteDiscordTicket, isDiscordStaff, openDiscordTicket, postTicketTranscript, reopenDiscordTicket } from "./discord-tickets";

const EPHEMERAL = 1 << 6;

type DiscordUser = { id: string; username: string; global_name?: string | null; avatar?: string | null };
type Option = { name: string; type?: number; value?: string | number; focused?: boolean; options?: Option[] };
type Interaction = {
  type: number;
  id: string;
  application_id: string;
  token: string;
  guild_id?: string;
  channel_id?: string;
  data?: {
    name?: string;
    custom_id?: string;
    values?: string[];
    options?: Option[];
    components?: { components?: { custom_id?: string; value?: string }[] }[];
  };
  user?: DiscordUser;
  member?: { user?: DiscordUser; roles?: string[] };
};

export async function discordConfig() {
  const settings = await getSettings();
  return {
    applicationId: settings.discordApplicationId || process.env.DISCORD_APPLICATION_ID || "",
    publicKey: settings.discordPublicKey || process.env.DISCORD_PUBLIC_KEY || "",
    token: settings.discordBotToken || process.env.DISCORD_BOT_TOKEN || "",
  };
}

export function verifyDiscordRequest(body: string, signature: string | null, timestamp: string | null, publicKey: string) {
  if (!signature || !timestamp || !/^[0-9a-f]{64}$/i.test(publicKey) || !/^[0-9a-f]+$/i.test(signature)) return false;
  const issued = Number(timestamp);
  if (!Number.isFinite(issued) || Math.abs(Date.now() / 1000 - issued) > 300) return false;
  try {
    const key = createPublicKey({
      key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(publicKey, "hex")]),
      format: "der",
      type: "spki",
    });
    return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

export function discordCommands() {
  const install = { integration_types: [0, 1], contexts: [0, 1, 2], dm_permission: true };
  return [
    { name: "connect", description: "How to connect this Discord account to FameX", ...install },
    { name: "balance", description: "Show your FameX balance", ...install },
    { name: "services", description: "Search FameX services", ...install, options: [{ name: "query", description: "Name to search for", type: 3, required: false }] },
    {
      name: "order",
      description: "Buy a service from your FameX balance",
      ...install,
      options: [
        { name: "service", description: "Service", type: 3, required: true, autocomplete: true },
        { name: "link", description: "Full link, starting with https://", type: 3, required: false },
        { name: "quantity", description: "Quantity", type: 4, required: false, min_value: 1 },
      ],
    },
    { name: "orders", description: "Show your latest FameX orders", ...install },
    { name: "daily", description: "Claim today's FameX reward", ...install },
    {
      name: "ticket",
      description: "Open a FameX support ticket",
      ...install,
      options: [
        { name: "subject", description: "Short subject", type: 3, required: true, max_length: 120 },
        { name: "message", description: "What you need help with", type: 3, required: true, max_length: 2000 },
      ],
    },
    { name: "tickets", description: "Show your latest FameX tickets", ...install },
    {
      name: "admin",
      description: "FameX staff tools",
      integration_types: [0],
      contexts: [0, 1],
      dm_permission: true,
      options: [
        {
          type: 1,
          name: "whois",
          description: "Look up a FameX account",
          options: [
            { name: "user", description: "Discord user", type: 6, required: false },
            { name: "query", description: "Email, name, or Discord ID", type: 3, required: false },
          ],
        },
        {
          type: 1,
          name: "balance",
          description: "Show another account's balance",
          options: [
            { name: "user", description: "Discord user", type: 6, required: false },
            { name: "query", description: "Email, name, or Discord ID", type: 3, required: false },
          ],
        },
        {
          type: 1,
          name: "give",
          description: "Add or remove balance",
          options: [
            { name: "amount", description: "Pounds to add, or a negative amount to remove", type: 3, required: true },
            { name: "reason", description: "Why the balance is changing", type: 3, required: true, max_length: 240 },
            { name: "user", description: "Discord user", type: 6, required: false },
            { name: "query", description: "Email, name, or Discord ID", type: 3, required: false },
          ],
        },
        {
          type: 1,
          name: "orders",
          description: "Show another account's latest orders",
          options: [
            { name: "user", description: "Discord user", type: 6, required: false },
            { name: "query", description: "Email, name, or Discord ID", type: 3, required: false },
          ],
        },
      ],
    },
  ];
}

export async function registerDiscordCommands() {
  const config = await discordConfig();
  if (!config.applicationId || !config.token) return { ok: false as const, error: "Add the application ID and bot token first." };
  const response = await fetch(`https://discord.com/api/v10/applications/${config.applicationId}/commands`, {
    method: "PUT",
    headers: { Authorization: `Bot ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(discordCommands()),
  });
  if (response.ok) return { ok: true as const };
  const detail = (await response.text()).slice(0, 240);
  return { ok: false as const, error: detail || "Discord refused the commands." };
}

export async function handleDiscordInteraction(interaction: Interaction, origin: string) {
  if (interaction.type === 1) return { type: 1 };
  const actor = interaction.member?.user ?? interaction.user;
  if (!actor) return message("FameX could not read this Discord account.");
  if (interaction.type === 4) return autocomplete(interaction);
  if (interaction.type === 5) return modalSubmit(interaction, actor);
  if (interaction.type === 3) return component(interaction, actor);
  if (interaction.type !== 2) return message("FameX does not recognise that action.");
  const name = interaction.data?.name;
  if (name === "connect") return connectPrompt(origin);
  if (name === "balance") return balance(actor, origin);
  if (name === "services") return services(actor, String(option(interaction, "query") ?? ""), origin);
  if (name === "order") return startOrder(interaction, actor, origin);
  if (name === "orders") return orders(actor, origin);
  if (name === "daily") return daily(actor, origin);
  if (name === "ticket") return startTicket(interaction, actor, String(option(interaction, "subject") ?? ""), String(option(interaction, "message") ?? ""), origin);
  if (name === "tickets") return listTickets(actor, origin);
  if (name === "admin") return adminCommand(interaction, actor, origin);
  return message("FameX does not recognise that command.");
}

function commandOptions(interaction: Interaction) {
  const first = interaction.data?.options?.[0];
  if (first && (first.type === 1 || first.type === 2) && first.options) return first.options;
  return interaction.data?.options ?? [];
}

function option(interaction: Interaction, name: string) {
  return commandOptions(interaction).find((item) => item.name === name)?.value;
}

function message(content: string, extra: Record<string, unknown> = {}) {
  return { type: 4, data: { content, flags: EPHEMERAL, ...extra } };
}

function embedMessage(title: string, description: string, components: unknown[] = []) {
  return {
    type: 4,
    data: {
      flags: EPHEMERAL,
      embeds: [{ title, description, color: 0xc6ff3d }],
      components,
    },
  };
}

async function linkedUser(discordId: string) {
  return prisma.user.findUnique({ where: { discordId } });
}

function connectPrompt(origin: string, content = "Connect Discord from your FameX account, then you can use commands here.") {
  const url = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin) || /^http:\/\/localhost(?::\d+)?$/i.test(origin) ? `${origin}/account` : "";
  return {
    type: 4,
    data: {
      flags: EPHEMERAL,
      content,
      ...(url ? { components: [{ type: 1, components: [{ type: 2, style: 5, label: "Connect", url }] }] } : {}),
    },
  };
}

async function balance(actor: DiscordUser, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  if (user.banned) return message("This FameX account is closed.");
  return embedMessage("Balance", formatPence(user.balancePence));
}

async function staffUser(actor: DiscordUser) {
  const user = await linkedUser(actor.id);
  if (!user || user.banned || user.disabled || !isStaff(user.role)) return null;
  return user;
}

async function adminCommand(interaction: Interaction, actor: DiscordUser, origin: string) {
  const staff = await staffUser(actor);
  if (!staff) return message("Only FameX admins can use this. Connect the Discord account on your admin user first.");
  const sub = interaction.data?.options?.[0]?.type === 1 ? interaction.data.options[0].name : "";
  const discordId = String(option(interaction, "user") ?? "");
  const query = String(option(interaction, "query") ?? "");
  const found = await findAccount(discordId, query);
  if ("error" in found) return message(found.error);
  const target = found.user;
  if (sub === "balance") return embedMessage(target.name, `Balance ${formatPence(target.balancePence)}\n${roleLabel(target.role)}`);
  if (sub === "orders") return staffOrders(target);
  if (sub === "give") return giveBalance(staff, target, String(option(interaction, "amount") ?? ""), String(option(interaction, "reason") ?? ""));
  return whois(target, origin);
}

async function findAccount(discordId: string, query: string): Promise<{ user: NonNullable<Awaited<ReturnType<typeof linkedUser>>> } | { error: string }> {
  if (discordId) {
    const user = await prisma.user.findUnique({ where: { discordId } });
    return user ? { user } : { error: "No FameX account is connected to that Discord user." };
  }
  const text = query.trim();
  if (!text) return { error: "Choose a Discord user, or enter an email, name, or Discord ID." };
  if (text.includes("@")) {
    const email = text.toLowerCase();
    const user = await prisma.user.findFirst({ where: { OR: [{ email: { equals: email, mode: "insensitive" } }, { emailKey: email }] } });
    return user ? { user } : { error: "No account uses that email." };
  }
  if (/^\d{17,20}$/.test(text)) {
    const user = await prisma.user.findUnique({ where: { discordId: text } });
    return user ? { user } : { error: "No FameX account is connected to that Discord ID." };
  }
  const matches = await prisma.user.findMany({
    where: {
      OR: [
        { name: { contains: text, mode: "insensitive" } },
        { email: { contains: text, mode: "insensitive" } },
        { discordName: { contains: text, mode: "insensitive" } },
      ],
    },
    take: 6,
    orderBy: { createdAt: "desc" },
  });
  if (matches.length === 1) return { user: matches[0] };
  if (matches.length === 0) return { error: "No account matches that." };
  const lines = matches.slice(0, 5).map((user) => `${user.name} · ${user.email}`);
  const more = matches.length > 5 ? "\nMore than 5 matches. Search by email." : "";
  return { error: `More than one account matches.\n${lines.join("\n")}${more}` };
}

async function whois(user: NonNullable<Awaited<ReturnType<typeof linkedUser>>>, origin: string) {
  const [orders, tickets] = await Promise.all([
    prisma.order.count({ where: { userId: user.id } }),
    prisma.ticket.count({ where: { userId: user.id } }),
  ]);
  const level = levelFor(user.loyaltyPence);
  const state = [user.banned ? "Suspended" : "", user.disabled ? "Disabled" : ""].filter(Boolean).join(", ");
  const link = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin) || /^http:\/\/localhost(?::\d+)?$/i.test(origin) ? `${origin}/admin/customers/${user.id}` : "";
  const lines = [
    user.email,
    roleLabel(user.role),
    `Balance ${formatPence(user.balancePence)}`,
    `${level.name} · ${formatPence(user.loyaltyPence)} topped up`,
    `${formatCount(orders)} orders · ${formatCount(tickets)} tickets`,
    `Joined ${formatDateTime(user.createdAt)}`,
    `Email ${user.emailVerified ? "verified" : "unverified"} · 2FA ${user.twoFactorEnabled ? "on" : "off"}`,
    user.discordId ? `Discord ${user.discordName || user.discordId} (${user.discordId})` : "Discord not connected",
    user.discordId ? `Roles ${user.discordRoles || "none"}` : "",
    state,
    link,
  ].filter(Boolean);
  return embedMessage(user.name, lines.join("\n"));
}

async function staffOrders(user: NonNullable<Awaited<ReturnType<typeof linkedUser>>>) {
  const rows = await prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5, include: { service: true } });
  if (rows.length === 0) return message(`${user.name} has not placed an order.`);
  const lines = rows.map((order) => {
    const name = catalogueCopy(order.service.nameOverride?.trim() || order.service.providerName).name;
    return `**${formatCount(order.number)}** ${name}\n${order.status} · ${formatPence(order.chargePence)}`;
  });
  return embedMessage(`${user.name}'s orders`, lines.join("\n\n"));
}

async function giveBalance(staff: NonNullable<Awaited<ReturnType<typeof linkedUser>>>, target: NonNullable<Awaited<ReturnType<typeof linkedUser>>>, raw: string, reason: string) {
  const trimmed = raw.trim();
  const negative = trimmed.startsWith("-");
  const amount = parsePoundsToPence(trimmed.replace(/^-/, ""));
  const note = reason.trim();
  if (!note || note.length > 240 || amount == null || amount === 0 || amount > 5_000_000) return message("Enter a reason and an amount up to £50,000, such as 10 or -5.");
  if ((target.role !== "customer" && staff.role !== "owner") || (target.role === "owner" && target.id !== staff.id)) return message("That account can only be changed by the owner.");
  const delta = negative ? -amount : amount;
  const updated = await prisma.user.updateMany({
    where: { id: target.id, ...(delta < 0 ? { balancePence: { gte: amount } } : {}) },
    data: { balancePence: { increment: delta } },
  });
  if (updated.count !== 1) return message(delta < 0 ? "That amount is higher than their balance." : "The balance was not changed.");
  await prisma.ledgerEntry.create({
    data: { userId: target.id, amountPence: delta, reason: "adjustment", note, refType: "admin", refId: staff.id },
  });
  await audit(staff.id, "balance.adjust", target.id, `${delta}:${note}`);
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${target.id}`);
  revalidatePath("/dashboard");
  const fresh = await prisma.user.findUnique({ where: { id: target.id }, select: { balancePence: true } });
  const verb = delta < 0 ? "Removed" : "Added";
  return embedMessage("Balance updated", `${verb} ${formatPence(Math.abs(delta))} ${delta < 0 ? "from" : "to"} ${target.name}.\nBalance ${formatPence(fresh?.balancePence ?? 0)}\n${note}`);
}

async function daily(actor: DiscordUser, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  if (user.banned) return message("This FameX account is closed.");
  const result = await claimReward(user.id);
  if (!result.ok && result.reason === "cap") return message("This month's reward limit is used.");
  if (!result.ok && result.reason === "off") return message("Daily rewards are turned off.");
  if (!result.ok && result.reason === "claimed" && "balancePence" in result) {
    return message(`Today's reward is already claimed. Your balance is ${formatPence(result.balancePence)}. Come back tomorrow for ${formatPence(result.nextAmount)}.`);
  }
  if (!result.ok) return message("Today's reward is already claimed.");
  return message(`Claimed. Your balance is ${formatPence(result.balancePence)}. Come back tomorrow for ${formatPence(result.nextAmount)}.`);
}

async function services(actor: DiscordUser, query: string, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  const matches = await searchServices(query, user.discountBps);
  if (matches.length === 0) return message("No services match that search.");
  const lines = matches.slice(0, 8).map((service) => `**${service.name}**\n${formatPence(service.ratePence)} per 1,000 · ${formatCount(service.min)} to ${formatCount(service.max)}`);
  return embedMessage("Services", lines.join("\n\n"));
}

async function orders(actor: DiscordUser, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  const rows = await prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5, include: { service: true } });
  if (rows.length === 0) return message("You have not placed an order yet.");
  const lines = rows.map((order) => {
    const name = catalogueCopy(order.service.nameOverride?.trim() || order.service.providerName).name;
    return `**${formatCount(order.number)}** ${name}\n${order.status} · ${formatPence(order.chargePence)}`;
  });
  return embedMessage("Orders", lines.join("\n\n"));
}

async function startOrder(interaction: Interaction, actor: DiscordUser, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  if (user.banned || user.disabled) return message("This FameX account cannot place orders.");
  const serviceId = String(option(interaction, "service") ?? "");
  const service = await loadService(serviceId, user.discountBps);
  if (!service) return message("Choose a service from the list.");
  if (service.kind !== "default" && service.kind !== "package") return message("This service has extra fields. Place it from New order on the website.");
  const link = String(option(interaction, "link") ?? "");
  const quantity = Number(option(interaction, "quantity") ?? 0);
  if (!link || (service.kind !== "package" && !quantity)) {
    return {
      type: 9,
      data: {
        custom_id: `m:${service.id}`,
        title: "Place order",
        components: [
          { type: 1, components: [{ type: 4, custom_id: "link", label: "Link", style: 1, placeholder: "https://", required: true, max_length: 200, value: link || undefined }] },
          { type: 1, components: [{ type: 4, custom_id: "quantity", label: "Quantity", style: 1, placeholder: String(service.min), required: service.kind !== "package", max_length: 10, value: quantity ? String(quantity) : undefined }] },
        ],
      },
    };
  }
  return preview(user.id, service, link, quantity);
}

async function modalSubmit(interaction: Interaction, actor: DiscordUser) {
  const customId = interaction.data?.custom_id ?? "";
  if (customId.startsWith("fx-ticket:")) return submitTicket(interaction, actor, customId.slice("fx-ticket:".length));
  if (!customId.startsWith("m:")) return message("FameX could not read that form.");
  const user = await linkedUser(actor.id);
  if (!user || user.banned || user.disabled) return message("This FameX account cannot place orders.");
  const service = await loadService(customId.slice(2), user.discountBps);
  if (!service) return message("That service is no longer available.");
  const fields = new Map<string, string>();
  for (const row of interaction.data?.components ?? []) {
    for (const field of row.components ?? []) {
      if (field.custom_id) fields.set(field.custom_id, field.value ?? "");
    }
  }
  return preview(user.id, service, fields.get("link") ?? "", Number(fields.get("quantity") ?? service.min));
}

async function preview(userId: string, service: Awaited<ReturnType<typeof loadService>>, link: string, quantity: number) {
  if (!service) return message("That service is no longer available.");
  if (!isHttpLink(link)) return message("Enter a full link, starting with https://");
  const amount = service.kind === "package" ? service.min : quantity;
  if (!Number.isInteger(amount) || amount < service.min || amount > service.max) return message(`Quantity must be from ${formatCount(service.min)} to ${formatCount(service.max)}.`);
  const pending = await prisma.discordOrder.create({
    data: { userId, serviceId: service.id, link: link.trim(), quantity: amount, expiresAt: new Date(Date.now() + 15 * 60 * 1000) },
  });
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const links = await recentLinks(userId);
  return confirmPayload(pending.id, service, link.trim(), amount, user?.balancePence ?? 0, links);
}

function confirmPayload(id: string, service: NonNullable<Awaited<ReturnType<typeof loadService>>>, link: string, quantity: number, balance: number, links: string[]) {
  const charge = chargeForQuantity(quantity, service.ratePence);
  const saved = links.filter((item) => item.length <= 100).slice(0, 25);
  const components: unknown[] = [];
  if (saved.length > 0) {
    components.push({
      type: 1,
      components: [
        {
          type: 3,
          custom_id: `ln:${id}`,
          placeholder: "Use a saved link",
          options: saved.map((item) => ({ label: item.replace(/^https?:\/\//, "").slice(0, 100), value: item })),
        },
      ],
    });
  }
  components.push({
    type: 1,
    components: [
      { type: 2, style: 3, label: `Place order · ${formatPence(charge)}`, custom_id: `ok:${id}` },
      { type: 2, style: 2, label: "Cancel", custom_id: `no:${id}` },
    ],
  });
  const short = balance < charge ? `\n\nAdd ${formatPence(charge - balance)} on the website before you confirm.` : "";
  return embedMessage(service.name, `${link}\n${formatCount(quantity)} · ${formatPence(charge)}\nBalance ${formatPence(balance)}${short}`, components);
}

async function component(interaction: Interaction, actor: DiscordUser) {
  const customId = interaction.data?.custom_id ?? "";
  if (customId === "fx-ticket-open") return ticketModal(interaction.data?.values?.[0] || "other");
  if (customId.startsWith("fx-ticket:")) return ticketModal(customId.slice("fx-ticket:".length));
  if (customId.startsWith("fx-close") || customId.startsWith("fx-reopen") || customId.startsWith("fx-transcript") || customId.startsWith("fx-delete")) {
    return ticketControls(interaction, actor, customId);
  }
  const [kind, id] = customId.split(":");
  const pending = id ? await prisma.discordOrder.findUnique({ where: { id } }) : null;
  const user = await linkedUser(actor.id);
  if (!pending || !user || pending.userId !== user.id || pending.expiresAt.getTime() < Date.now()) return message("That order has expired. Run /order again.");
  if (kind === "no") {
    await prisma.discordOrder.delete({ where: { id: pending.id } }).catch(() => undefined);
    return { type: 7, data: { content: "Cancelled.", embeds: [], components: [], flags: EPHEMERAL } };
  }
  if (kind === "ln") {
    const link = interaction.data?.values?.[0] ?? pending.link;
    if (!isHttpLink(link)) return message("That link is not valid.");
    await prisma.discordOrder.update({ where: { id: pending.id }, data: { link } });
    const service = await loadService(pending.serviceId, user.discountBps);
    if (!service) return message("That service is no longer available.");
    const links = await recentLinks(user.id);
    const payload = confirmPayload(pending.id, service, link, pending.quantity, user.balancePence, links);
    return { type: 7, data: payload.data };
  }
  if (kind !== "ok") return message("FameX could not read that button.");
  const service = await loadService(pending.serviceId, user.discountBps);
  if (!service) return message("That service is no longer available.");
  const charge = chargeForQuantity(pending.quantity, service.ratePence);
  if (user.balancePence < charge) return message(`Add ${formatPence(charge - user.balancePence)} on the website, then run /order again.`);
  after(async () => {
    const result = await placeOrder({
      userId: user.id,
      serviceId: pending.serviceId,
      link: pending.link,
      quantity: pending.quantity,
      idempotencyKey: createHash("sha256").update(pending.id).digest("hex").slice(0, 40),
    });
    await prisma.discordOrder.delete({ where: { id: pending.id } }).catch(() => undefined);
    const content = result.ok
      ? `Order ${formatCount(result.number)} is placed. Your balance is ${formatPence(result.balancePence)}.`
      : result.error === "insufficient"
        ? "Your balance does not cover this order. Add funds on the website."
        : result.error === "link"
          ? "That link is not valid."
          : result.error === "quantity"
            ? "That quantity is not available for this service."
            : "FameX could not place that order.";
    await fetch(`https://discord.com/api/v10/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, embeds: [], components: [] }),
    }).catch(() => undefined);
  });
  return { type: 6, data: { flags: EPHEMERAL } };
}

async function autocomplete(interaction: Interaction) {
  const focused = interaction.data?.options?.find((item) => item.focused);
  const query = String(focused?.value ?? "");
  const actor = interaction.member?.user ?? interaction.user;
  const user = actor ? await linkedUser(actor.id) : null;
  const matches = await searchServices(query, user ? (await loyaltyFor(user.id)).appliedBps : 0);
  return {
    type: 8,
    data: {
      choices: matches.slice(0, 25).map((service) => ({
        name: `${service.name} · ${formatPence(service.ratePence)}`.slice(0, 100),
        value: service.id,
      })),
    },
  };
}

async function searchServices(query: string, discountBps: number) {
  const needle = query.trim();
  const rows = await prisma.service.findMany({
    where: {
      enabled: true,
      available: true,
      providerServiceId: { in: featuredServiceIds() },
      ...(needle ? { OR: [{ providerName: { contains: needle } }, { nameOverride: { contains: needle } }] } : {}),
    },
    orderBy: { providerName: "asc" },
    take: 25,
  });
  const settings = await getSettings();
  return rows.map((service) => {
    const featured = featuredService(service.providerServiceId);
    const copy = catalogueCopy(service.providerName);
    return {
      id: service.id,
      name: featured?.name ?? copy.name,
      min: service.providerMin,
      max: service.providerMax,
      ratePence: listRatePence(service, settings, discountBps),
      kind: orderKind(service.providerType),
    };
  });
}

async function loadService(id: string, discountBps: number) {
  if (!id) return null;
  const service = await prisma.service.findUnique({ where: { id } });
  if (!service || !service.enabled || !service.available) return null;
  const settings = await getSettings();
  const copy = catalogueCopy(service.nameOverride?.trim() || service.providerName);
  return {
    id: service.id,
    name: copy.name,
    min: service.providerMin,
    max: service.providerMax,
    ratePence: listRatePence(service, settings, discountBps),
    kind: orderKind(service.providerType),
  };
}

const TICKET_LABELS: Record<string, string> = {
  order: "Order",
  payment: "Payment",
  account: "Account",
  other: "Something else",
};

function ticketModal(kind: string) {
  const label = TICKET_LABELS[kind] ?? "Support";
  return {
    type: 9,
    data: {
      custom_id: `fx-ticket:${kind}`,
      title: `${label} ticket`.slice(0, 45),
      components: [
        { type: 1, components: [{ type: 4, custom_id: "subject", label: "Topic", style: 1, required: true, max_length: 100, value: label }] },
        { type: 1, components: [{ type: 4, custom_id: "message", label: "Message", style: 2, required: true, max_length: 1000, placeholder: "What do you need help with?" }] },
      ],
    },
  };
}

function ticketFields(interaction: Interaction) {
  const fields = new Map<string, string>();
  for (const row of interaction.data?.components ?? []) {
    for (const field of row.components ?? []) {
      if (field.custom_id) fields.set(field.custom_id, field.value ?? "");
    }
  }
  return fields;
}

async function finishInteraction(_interaction: Interaction, task: () => Promise<string>) {
  try {
    return message(await task());
  } catch (error) {
    console.error("Discord interaction failed:", error instanceof Error ? error.message : error);
    return message("FameX could not finish that. Try again in a moment.");
  }
}

function ticketOpenedText(opened: { error?: string; channelId?: string }) {
  if ("error" in opened && opened.error) return opened.error;
  if (opened.channelId) return `Ticket opened: <#${opened.channelId}>`;
  return "The ticket channel could not be created. Try again in a moment.";
}

async function submitTicket(interaction: Interaction, actor: DiscordUser, kind: string) {
  const user = await linkedUser(actor.id);
  if (user?.banned) return message("This FameX account is closed.");
  if (!rateLimit(`ticket:${user?.id || actor.id}`, 5, 60 * 60_000).ok) return message("Too many tickets. Try again later.");
  const fields = ticketFields(interaction);
  const label = TICKET_LABELS[kind] ?? "Support";
  const subject = fields.get("subject")?.trim() || label;
  const body = fields.get("message")?.trim() || "";
  if (body.length < 2) return message("Add a short message so we know what you need.");
  return finishInteraction(interaction, async () => {
    const opened = await openDiscordTicket({
      userId: user?.id,
      discordId: actor.id,
      username: actor.username,
      kind,
      subject: `${label}: ${subject}`.slice(0, 120),
      body,
    });
    revalidatePath("/support");
    revalidatePath("/admin/tickets");
    return ticketOpenedText(opened);
  });
}

function closeConfirm() {
  return {
    type: 4,
    data: {
      content: "Are you sure you would like to close this ticket?",
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 4, label: "Close", custom_id: "fx-close-yes" },
            { type: 2, style: 2, label: "Cancel", custom_id: "fx-close-no" },
          ],
        },
      ],
    },
  };
}

function deleteConfirm() {
  return {
    type: 4,
    data: {
      content: "Are you sure you would like to delete this ticket channel? The conversation stays on the website.",
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 4, label: "Delete", custom_id: "fx-delete-yes" },
            { type: 2, style: 2, label: "Cancel", custom_id: "fx-delete-no" },
          ],
        },
      ],
    },
  };
}

function replaceControl(content: string, mention?: string) {
  return {
    type: 7,
    data: {
      content,
      embeds: [],
      components: [],
      allowed_mentions: { parse: [], users: mention ? [mention] : [] },
    },
  };
}

async function ticketControls(interaction: Interaction, actor: DiscordUser, customId: string) {
  const channelId = interaction.channel_id ?? "";
  if (!channelId) return message("Open this from the ticket channel.");
  const staff = isDiscordStaff(interaction.member?.roles ?? []);
  if (customId === "fx-close") return closeConfirm();
  if (customId === "fx-close-no") return replaceControl("Close cancelled.");
  if (customId === "fx-delete") return staff ? deleteConfirm() : message("Only FameX staff can delete a ticket.");
  if (customId === "fx-delete-no") return replaceControl("Delete cancelled.");
  if ((customId === "fx-reopen" || customId === "fx-transcript" || customId === "fx-delete-yes") && !staff) {
    return message("Only FameX staff can use that.");
  }
  if (customId === "fx-close-yes") {
    const error = await closeDiscordTicket(channelId, actor.id, false);
    revalidatePath("/support");
    revalidatePath("/admin/tickets");
    if (error) return message(error);
    return replaceControl(`Ticket Closed by <@${actor.id}>`, actor.id);
  }
  if (customId === "fx-delete-yes") {
    const error = await deleteDiscordTicket(channelId);
    revalidatePath("/support");
    revalidatePath("/admin/tickets");
    return message(error || "Ticket channel deleted. The conversation stays on the website.");
  }
  return finishInteraction(interaction, async () => {
    const error = customId === "fx-transcript" ? await postTicketTranscript(channelId) : await reopenDiscordTicket(channelId, actor.id);
    revalidatePath("/support");
    revalidatePath("/admin/tickets");
    return error || (customId === "fx-transcript" ? "Transcript posted." : "Ticket reopened.");
  });
}

async function openTicketTopic(interaction: Interaction, actor: DiscordUser, kind: string) {
  const user = await linkedUser(actor.id);
  if (user?.banned) return message("This FameX account is closed.");
  if (!rateLimit(`ticket:${user?.id || actor.id}`, 5, 60 * 60_000).ok) return message("Too many tickets. Try again later.");
  const label = TICKET_LABELS[kind] ?? "Support";
  return finishInteraction(interaction, async () => {
    const opened = await openDiscordTicket({
      userId: user?.id,
      discordId: actor.id,
      username: actor.username,
      kind,
      subject: label,
      body: "",
    });
    revalidatePath("/support");
    revalidatePath("/admin/tickets");
    return ticketOpenedText(opened);
  });
}

async function startTicket(interaction: Interaction, actor: DiscordUser, subjectRaw: string, bodyRaw: string, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  if (user.banned) return message("This FameX account is closed.");
  if (!rateLimit(`ticket:${user.id}`, 5, 60 * 60_000).ok) return message("Too many tickets. Try again later.");
  return finishInteraction(interaction, async () => {
    const opened = await openDiscordTicket({ userId: user.id, discordId: actor.id, username: actor.username, subject: subjectRaw, body: bodyRaw });
    revalidatePath("/support");
    revalidatePath("/admin/tickets");
    return ticketOpenedText(opened);
  });
}

async function listTickets(actor: DiscordUser, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  if (user.banned) return message("This FameX account is closed.");
  const tickets = await prisma.ticket.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: 8,
    select: { number: true, subject: true, status: true, updatedAt: true },
  });
  if (!tickets.length) return message("You have no tickets yet. Use /ticket to open one.");
  const lines = tickets.map((ticket) => `${ticket.number ? `#${String(ticket.number).padStart(4, "0")} · ` : ""}${ticket.status} · ${ticket.subject}`).join("\n");
  return embedMessage("Your tickets", lines);
}
