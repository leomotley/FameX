import "server-only";
import { createHash, createPublicKey, verify } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { formatCount, formatPence } from "./format";
import { chargeForQuantity, listRatePence } from "./money";
import { isHttpLink, orderKind } from "./order-kind";
import { placeOrder } from "./orders";
import { claimReward } from "./rewards";
import { catalogueCopy, featuredService, featuredServiceIds } from "./catalogue-name";
import { recentLinks } from "./services";
import { rateLimit } from "./rate-limit";
import { getSettings } from "./settings";
import { prisma } from "./db";

const EPHEMERAL = 1 << 6;

type DiscordUser = { id: string; username: string; global_name?: string | null; avatar?: string | null };
type Option = { name: string; type?: number; value?: string | number; focused?: boolean; options?: Option[] };
type Interaction = {
  type: number;
  id: string;
  application_id: string;
  token: string;
  data?: {
    name?: string;
    custom_id?: string;
    values?: string[];
    options?: Option[];
    components?: { components?: { custom_id?: string; value?: string }[] }[];
  };
  user?: DiscordUser;
  member?: { user?: DiscordUser };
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
    { name: "disconnect", description: "Disconnect this Discord account from FameX", ...install },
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
  if (name === "disconnect") return disconnect(actor);
  if (name === "balance") return balance(actor, origin);
  if (name === "services") return services(actor, String(option(interaction, "query") ?? ""), origin);
  if (name === "order") return startOrder(interaction, actor, origin);
  if (name === "orders") return orders(actor, origin);
  if (name === "daily") return daily(actor, origin);
  if (name === "ticket") return openTicket(actor, String(option(interaction, "subject") ?? ""), String(option(interaction, "message") ?? ""), origin);
  if (name === "tickets") return listTickets(actor, origin);
  return message("FameX does not recognise that command.");
}

function option(interaction: Interaction, name: string) {
  return interaction.data?.options?.find((item) => item.name === name)?.value;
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

async function disconnect(actor: DiscordUser) {
  const user = await linkedUser(actor.id);
  if (!user) return message("This Discord account is not connected.");
  await prisma.account.deleteMany({ where: { userId: user.id, providerId: "discord" } });
  await prisma.user.update({ where: { id: user.id }, data: { discordId: null, discordName: "", discordAvatar: "" } });
  return message("Disconnected. Your FameX account is unchanged.");
}

async function balance(actor: DiscordUser, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  if (user.banned) return message("This FameX account is closed.");
  return embedMessage("Balance", formatPence(user.balancePence));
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
  const matches = await searchServices(query, user?.discountBps ?? 0);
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

async function openTicket(actor: DiscordUser, subjectRaw: string, bodyRaw: string, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  if (user.banned) return message("This FameX account is closed.");
  const subject = subjectRaw.trim().slice(0, 120);
  const body = bodyRaw.trim().slice(0, 2000);
  if (subject.length < 3 || body.length < 2) return message("Add a subject and a message.");
  if (!rateLimit(`ticket:${user.id}`, 5, 60 * 60_000).ok) return message("Too many tickets. Try again later.");
  const ticket = await prisma.ticket.create({
    data: {
      userId: user.id,
      subject,
      messages: { create: { authorId: user.id, body } },
    },
  });
  revalidatePath("/support");
  revalidatePath("/admin/tickets");
  return embedMessage("Ticket opened", `${subject}\n\nWe will reply in your FameX account. Ticket ${ticket.id}.`);
}

async function listTickets(actor: DiscordUser, origin: string) {
  const user = await linkedUser(actor.id);
  if (!user) return connectPrompt(origin);
  if (user.banned) return message("This FameX account is closed.");
  const tickets = await prisma.ticket.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: 8,
    select: { subject: true, status: true, updatedAt: true },
  });
  if (!tickets.length) return message("You have no tickets yet. Use /ticket to open one.");
  const lines = tickets.map((ticket) => `${ticket.status} · ${ticket.subject}`).join("\n");
  return embedMessage("Your tickets", lines);
}
