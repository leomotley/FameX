import "server-only";
import { ChannelType, OverwriteType, type Client, type GuildBasedChannel, type Message, type TextChannel, type ThreadChannel } from "discord.js";
import { prisma } from "./db";
import { discordBotPost } from "./discord-notify";
import { FAMEX_GUILD_ID } from "./discord-roles";

const TICKET_TOOL_BOT_ID = "557628352828014614";
const SUPPORT_CATEGORY_ID = "1191801558195769435";
const STAFF_ROLE_IDS = ["1191795993352622100", "1191797230890397766", "1191799643114324038"];
const VIEW = 1 << 10;
const SEND = 1 << 11;
const EMBED = 1 << 14;
const ATTACH = 1 << 15;
const HISTORY = 1 << 16;
const MANAGE = (1 << 4) | (1 << 13);
const TALK = VIEW | SEND | EMBED | ATTACH | HISTORY;

function asTicketChannel(channel: GuildBasedChannel | null) {
  if (!channel || channel.guildId !== FAMEX_GUILD_ID) return null;
  if (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.PublicThread) return null;
  const parentName = "parent" in channel && channel.parent ? channel.parent.name : "";
  const supportTicket = /^support$/i.test(parentName) && channel.name.toLowerCase() !== "tickets";
  if (!supportTicket && !/ticket/i.test(channel.name) && !/ticket/i.test(parentName)) return null;
  return channel as TextChannel | ThreadChannel;
}

function messageText(message: Message) {
  const embed = message.embeds
    .map((item) => [item.title, item.description, ...item.fields.map((field) => `${field.name}: ${field.value}`)].filter(Boolean).join("\n"))
    .filter(Boolean)
    .join("\n\n");
  return [message.content, embed].filter(Boolean).join("\n\n").trim().slice(0, 4000);
}

async function openerId(channel: TextChannel | ThreadChannel) {
  if (channel.type === ChannelType.GuildText) {
    const member = channel.permissionOverwrites.cache.find(
      (overwrite) => overwrite.type === OverwriteType.Member && overwrite.id !== channel.client.user?.id && overwrite.id !== TICKET_TOOL_BOT_ID,
    );
    if (member) return member.id;
  }
  const messages = await channel.messages.fetch({ limit: 15 }).catch(() => null);
  if (!messages) return "";
  for (const message of messages.values()) {
    const mention = message.mentions.users.find((user) => !user.bot);
    if (mention) return mention.id;
    if (!message.author.bot) return message.author.id;
  }
  return "";
}

async function recordMessage(ticketId: string, ownerId: string, message: Message) {
  const body = messageText(message);
  if (!body) return;
  const linked = message.author.bot ? null : await prisma.user.findUnique({ where: { discordId: message.author.id }, select: { id: true } });
  const speaker = message.member?.displayName || message.author.globalName || message.author.username;
  await prisma.ticketMessage.create({
    data: {
      ticketId,
      authorId: linked?.id || ownerId,
      discordMessageId: message.id,
      body: linked ? body : `${speaker}: ${body}`.slice(0, 4000),
    },
  }).catch(() => undefined);
  await prisma.ticket.update({ where: { id: ticketId }, data: { updatedAt: new Date() } }).catch(() => undefined);
}

export async function importTicketChannel(channel: GuildBasedChannel | null) {
  const ticketChannel = asTicketChannel(channel);
  if (!ticketChannel) return;
  const existing = await prisma.ticket.findUnique({ where: { discordChannelId: ticketChannel.id }, select: { id: true } });
  if (existing) return;
  const discordId = await openerId(ticketChannel);
  if (!discordId) return;
  const user = await prisma.user.findUnique({ where: { discordId }, select: { id: true } });
  if (!user) return;
  const parsed = ticketChannel.name.match(/(\d+)$/);
  const number = parsed ? Number(parsed[1]) : null;
  const taken = number ? await prisma.ticket.findUnique({ where: { number }, select: { id: true } }) : null;
  const ticket = await prisma.ticket.create({
    data: {
      userId: user.id,
      number: taken ? null : number,
      subject: number ? `Ticket #${ticketDigits(number)}` : `Discord: ${ticketChannel.name}`.slice(0, 180),
      status: /^closed-/i.test(ticketChannel.name) ? "closed" : "open",
      discordChannelId: ticketChannel.id,
    },
  }).catch(() => null);
  if (!ticket) return;
  const messages = await ticketChannel.messages.fetch({ limit: 50 }).catch(() => null);
  if (!messages) return;
  const ordered = [...messages.values()].sort((left, right) => left.createdTimestamp - right.createdTimestamp);
  for (const message of ordered) await recordMessage(ticket.id, user.id, message);
}

async function attachChannelTicket(message: Message) {
  const name = "name" in message.channel && typeof message.channel.name === "string" ? message.channel.name : "";
  const match = name.match(/^(?:closed-)?ticket-(\d+)$/i);
  if (!match || message.author.bot) return null;
  const email = message.content.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0]?.toLowerCase() ?? "";
  const byDiscord = await prisma.user.findUnique({ where: { discordId: message.author.id }, select: { id: true } });
  const byEmail = email ? await prisma.user.findFirst({ where: { email }, select: { id: true } }) : null;
  const user = byDiscord ?? byEmail;
  if (!user) return null;
  const number = Number(match[1]);
  const taken = await prisma.ticket.findUnique({ where: { number }, select: { id: true } });
  const ticket = await prisma.ticket.create({
    data: {
      userId: user.id,
      number: taken ? null : number,
      subject: `Ticket #${ticketDigits(number)}`,
      status: name.startsWith("closed-") ? "closed" : "open",
      discordChannelId: message.channelId,
    },
  }).catch(() => null);
  if (!ticket) return null;
  const history = await message.channel.messages.fetch({ limit: 30 }).catch(() => null);
  if (history) {
    const ordered = [...history.values()].sort((left, right) => left.createdTimestamp - right.createdTimestamp);
    for (const item of ordered) await recordMessage(ticket.id, user.id, item);
  }
  return ticket;
}

export async function recordTicketChannelMessage(message: Message) {
  if (!message.guildId || message.guildId !== FAMEX_GUILD_ID) return;
  if (message.author.id === message.client.user?.id) return;
  let ticket = await prisma.ticket.findUnique({ where: { discordChannelId: message.channelId }, select: { id: true, userId: true, status: true } });
  if (!ticket) {
    const attached = await attachChannelTicket(message);
    if (!attached) return;
    return;
  }
  if (ticket.status === "closed") return;
  await recordMessage(ticket.id, ticket.userId, message);
  const linked = message.author.bot ? null : await prisma.user.findUnique({ where: { discordId: message.author.id }, select: { id: true, role: true } });
  const staff = linked ? linked.role === "owner" || linked.role === "admin" || message.member?.roles.cache.some((role) => STAFF_ROLE_IDS.includes(role.id)) : false;
  const next = staff && linked?.id !== ticket.userId ? "answered" : ticket.status === "answered" ? "open" : "";
  if (next) await prisma.ticket.update({ where: { id: ticket.id }, data: { status: next } }).catch(() => undefined);
}

const TICKETS_CHANNEL_ID = "1191803685420937216";
const TOPICS: Record<string, string> = {
  order: "Order",
  payment: "Payment",
  account: "Account",
  other: "Something else",
};

export function ticketTopic(kind: string) {
  return TOPICS[kind] ?? "Support";
}

function ticketDigits(number: number) {
  return String(number).padStart(4, "0");
}

function closeButton() {
  return { type: 1, components: [{ type: 2, style: 4, label: "Close", custom_id: "fx-close", emoji: { name: "🔒" } }] };
}

function reopenButton() {
  return { type: 1, components: [{ type: 2, style: 3, label: "Reopen", custom_id: "fx-reopen" }] };
}

async function botToken() {
  return (await prisma.setting.findUnique({ where: { id: "default" }, select: { discordBotToken: true } }))?.discordBotToken.trim() || "";
}

let issuedTicketNumber = 0;

async function takeTicketNumber(token: string) {
  if (!issuedTicketNumber) issuedTicketNumber = (await nextTicketNumber(token)) - 1;
  issuedTicketNumber += 1;
  return issuedTicketNumber;
}

async function nextTicketNumber(token: string) {
  const [row, listed] = await Promise.all([
    prisma.ticket.aggregate({ _max: { number: true } }),
    token
      ? fetch(`https://discord.com/api/v10/guilds/${FAMEX_GUILD_ID}/channels`, { headers: { Authorization: `Bot ${token}` } }).then((response) =>
          response.ok ? (response.json() as Promise<{ name?: string }[]>) : [],
        )
      : Promise.resolve([]),
  ]);
  let max = row._max.number ?? 0;
  for (const channel of listed) {
    const match = channel.name?.match(/^(?:closed-)?ticket-(\d+)$/i);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

async function resetTicketMenu(token: string) {
  const messages = await fetch(`https://discord.com/api/v10/channels/${TICKETS_CHANNEL_ID}/messages?limit=20`, {
    headers: { Authorization: `Bot ${token}` },
  }).then((response) => (response.ok ? (response.json() as Promise<{ id: string; embeds?: { footer?: { text?: string } }[]; components?: unknown[] }[]>) : []));
  const panel = messages.find((message) => message.embeds?.some((embed) => embed.footer?.text === "FameX tickets"));
  if (!panel?.components) return;
  await fetch(`https://discord.com/api/v10/channels/${TICKETS_CHANNEL_ID}/messages/${panel.id}`, {
    method: "PATCH",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ components: panel.components, allowed_mentions: { parse: [] } }),
  }).catch(() => undefined);
}

export async function openDiscordTicket(input: { userId?: string | null; discordId: string; username: string; subject: string; body: string; kind?: string }) {
  const subject = input.subject.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 2000);
  if (subject.length < 3) return { error: "Choose a topic first." as const };
  if (input.userId) {
    const open = await prisma.ticket.count({ where: { userId: input.userId, status: { not: "closed" }, discordChannelId: { not: null } } });
    if (open >= 3) return { error: "You already have 3 open tickets. Reply in one of those, or close one." as const };
  }
  const token = await botToken();
  if (!token) return { error: "Tickets are not available right now." as const };
  const number = await takeTicketNumber(token);
  const digits = ticketDigits(number);
  const me = await fetch("https://discord.com/api/v10/users/@me", { headers: { Authorization: `Bot ${token}` } }).then((response) => response.json() as Promise<{ id?: string }>);
  const overwrites = [
    { id: FAMEX_GUILD_ID, type: 0, deny: String(VIEW) },
    ...STAFF_ROLE_IDS.map((id) => ({ id, type: 0, allow: String(TALK) })),
    { id: input.discordId, type: 1, allow: String(TALK) },
    ...(me.id ? [{ id: me.id, type: 1, allow: String(TALK | MANAGE) }] : []),
  ];
  const created = await fetch(`https://discord.com/api/v10/guilds/${FAMEX_GUILD_ID}/channels`, {
    method: "POST",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `ticket-${digits}`,
      type: 0,
      parent_id: SUPPORT_CATEGORY_ID,
      topic: subject.slice(0, 100),
      permission_overwrites: overwrites,
    }),
  });
  if (!created.ok) return { error: "The ticket channel could not be created. Try again in a moment." as const };
  const channel = (await created.json()) as { id?: string };
  if (!channel.id) return { error: "The ticket channel could not be created. Try again in a moment." as const };
  let ticketId = "";
  if (input.userId) {
    const ticket = await prisma.ticket.create({
      data: {
        userId: input.userId,
        number,
        subject,
        status: "open",
        discordChannelId: channel.id,
        messages: { create: { authorId: input.userId, body: body || `Opened from Discord. Topic: ${subject}` } },
      },
    });
    ticketId = ticket.id;
  }
  const accountLine = input.userId
    ? "This ticket is on your FameX account. Replies here and replies on the website stay in one thread."
    : "Reply with the email on your FameX account and this ticket will show there too.";
  const brief = {
    content: `<@${input.discordId}>`,
    embeds: [
      {
        title: `Ticket #${digits}`,
        description: `Support will be with you shortly.\n\n${accountLine}`,
        color: 0xc6ff3d,
        fields: [
          { name: "Topic", value: subject.slice(0, 1024) },
          { name: "Message", value: (body || "No message yet.").slice(0, 1024) },
        ],
        footer: { text: "FameX ticket" },
      },
    ],
    components: [closeButton()],
  };
  const posted = await discordBotPost(channel.id, brief, { users: [input.discordId] });
  if (!posted) await discordBotPost(channel.id, brief, { users: [input.discordId] });
  void resetTicketMenu(token);
  return { ticketId, channelId: channel.id, number };
}

export async function mirrorTicketMessage(ticketId: string, messageId: string, authorName: string, body: string, staff: boolean) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: { discordChannelId: true, user: { select: { discordId: true } } },
  });
  if (!ticket?.discordChannelId) return;
  const discordId = staff ? ticket.user.discordId : "";
  const posted = await discordBotPost(
    ticket.discordChannelId,
    {
      ...(discordId ? { content: `<@${discordId}>` } : {}),
      embeds: [
        {
          title: staff ? "FameX" : authorName,
          description: body.slice(0, 4000),
          color: staff ? 0xc6ff3d : 0xe4e4e7,
        },
      ],
    },
    discordId ? { users: [discordId] } : {},
  );
  if (posted?.id) {
    await prisma.ticketMessage.update({ where: { id: messageId }, data: { discordMessageId: posted.id } }).catch(() => undefined);
  }
}

export async function setDiscordTicketLock(channelId: string, locked: boolean) {
  const token = (await prisma.setting.findUnique({ where: { id: "default" }, select: { discordBotToken: true } }))?.discordBotToken.trim() || "";
  if (!token) return;
  const channel = await fetch(`https://discord.com/api/v10/channels/${channelId}`, { headers: { Authorization: `Bot ${token}` } }).then((response) =>
    response.ok ? (response.json() as Promise<{ permission_overwrites?: { id: string; type: number; allow?: string; deny?: string }[]; name?: string }>) : null,
  );
  if (!channel?.permission_overwrites) return;
  const overwrites = channel.permission_overwrites.map((overwrite) => {
    if (overwrite.type !== 1 || STAFF_ROLE_IDS.includes(overwrite.id)) return overwrite;
    const deny = BigInt(overwrite.deny || "0");
    const allow = BigInt(overwrite.allow || "0");
    return {
      ...overwrite,
      allow: String(locked ? allow & ~BigInt(SEND) : allow | BigInt(SEND)),
      deny: String(locked ? deny | BigInt(SEND) : deny & ~BigInt(SEND)),
    };
  });
  const digits = channel.name?.match(/(\d+)$/)?.[1];
  const name = digits ? `${locked ? "closed" : "ticket"}-${digits}` : locked ? `closed-${(channel.name ?? "ticket").replace(/^closed-/, "")}` : (channel.name ?? "ticket").replace(/^closed-/, "");
  await fetch(`https://discord.com/api/v10/channels/${channelId}`, {
    method: "PATCH",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ permission_overwrites: overwrites, name: name.slice(0, 100) }),
  });
}

export async function closeDiscordTicket(channelId: string, actorId: string) {
  const ticket = await prisma.ticket.findUnique({ where: { discordChannelId: channelId } });
  if (ticket?.status === "closed") return "That ticket is already closed.";
  if (ticket) await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "closed" } });
  await setDiscordTicketLock(channelId, true);
  await discordBotPost(
    channelId,
    {
      content: /^\d{17,20}$/.test(actorId) ? `<@${actorId}> closed this ticket.` : "Closed from the FameX website.",
      embeds: [{ title: "Ticket closed", description: "The channel stays so the conversation is kept. Anyone here can reopen it.", color: 0xc6ff3d }],
      components: [reopenButton()],
    },
    { users: [actorId] },
  );
  return "";
}

export async function reopenDiscordTicket(channelId: string, actorId: string) {
  const ticket = await prisma.ticket.findUnique({ where: { discordChannelId: channelId } });
  if (ticket) await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "open" } });
  await setDiscordTicketLock(channelId, false);
  await discordBotPost(
    channelId,
    {
      content: /^\d{17,20}$/.test(actorId) ? `<@${actorId}> reopened this ticket.` : "Reopened from the FameX website.",
      embeds: [{ title: "Ticket reopened", description: "You can reply in this channel again. Anyone here can close it.", color: 0xc6ff3d }],
      components: [closeButton()],
    },
    { users: [actorId] },
  );
  return "";
}

export async function closeTicketChannel(channelId: string) {
  await prisma.ticket.updateMany({ where: { discordChannelId: channelId, status: { not: "closed" } }, data: { status: "closed" } });
}

export async function importOpenTicketChannels(client: Client) {
  const guild = await client.guilds.fetch(FAMEX_GUILD_ID).catch(() => null);
  if (!guild) return;
  const channels = await guild.channels.fetch().catch(() => null);
  if (channels) {
    for (const channel of channels.values()) await importTicketChannel(channel);
  }
  const threads = await guild.channels.fetchActiveThreads().catch(() => null);
  if (threads) {
    for (const thread of threads.threads.values()) await importTicketChannel(thread);
  }
}
