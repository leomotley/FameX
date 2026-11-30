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
  const ticket = await prisma.ticket.create({
    data: {
      userId: user.id,
      subject: `Discord: ${ticketChannel.name}`.slice(0, 180),
      status: "open",
      discordChannelId: ticketChannel.id,
    },
  }).catch(() => null);
  if (!ticket) return;
  const messages = await ticketChannel.messages.fetch({ limit: 50 }).catch(() => null);
  if (!messages) return;
  const ordered = [...messages.values()].sort((left, right) => left.createdTimestamp - right.createdTimestamp);
  for (const message of ordered) await recordMessage(ticket.id, user.id, message);
}

export async function recordTicketChannelMessage(message: Message) {
  if (!message.guildId || message.guildId !== FAMEX_GUILD_ID) return;
  if (message.author.id === message.client.user?.id) return;
  const ticket = await prisma.ticket.findUnique({ where: { discordChannelId: message.channelId }, select: { id: true, userId: true, status: true } });
  if (!ticket || ticket.status === "closed") return;
  await recordMessage(ticket.id, ticket.userId, message);
  const linked = message.author.bot ? null : await prisma.user.findUnique({ where: { discordId: message.author.id }, select: { id: true, role: true } });
  const staff = linked ? linked.role === "owner" || linked.role === "admin" || message.member?.roles.cache.some((role) => STAFF_ROLE_IDS.includes(role.id)) : false;
  if (staff && linked?.id !== ticket.userId) {
    await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "answered" } }).catch(() => undefined);
  }
}

function ticketSlug(name: string) {
  const clean = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return clean || "member";
}

export async function openDiscordTicket(input: { userId: string; discordId: string; username: string; subject: string; body: string }) {
  const subject = input.subject.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 2000);
  if (subject.length < 3 || body.length < 2) return { error: "Add a subject and a message." as const };
  const open = await prisma.ticket.count({ where: { userId: input.userId, status: { not: "closed" }, discordChannelId: { not: null } } });
  if (open >= 3) return { error: "You already have 3 open Discord tickets. Reply in one of those first." as const };
  const ticket = await prisma.ticket.create({
    data: {
      userId: input.userId,
      subject,
      status: "open",
      messages: { create: { authorId: input.userId, body } },
    },
  });
  const token = (await prisma.setting.findUnique({ where: { id: "default" }, select: { discordBotToken: true } }))?.discordBotToken.trim() || "";
  if (!token) return { ticketId: ticket.id, channelId: "" };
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
      name: `ticket-${ticketSlug(input.username)}`.slice(0, 90),
      type: 0,
      parent_id: SUPPORT_CATEGORY_ID,
      topic: subject.slice(0, 180),
      permission_overwrites: overwrites,
    }),
  });
  if (!created.ok) return { ticketId: ticket.id, channelId: "" };
  const channel = (await created.json()) as { id?: string };
  if (!channel.id) return { ticketId: ticket.id, channelId: "" };
  await prisma.ticket.update({ where: { id: ticket.id }, data: { discordChannelId: channel.id } });
  await discordBotPost(
    channel.id,
    {
      content: `<@${input.discordId}>`,
      embeds: [
        {
          title: subject,
          description: `${body}\n\nReply in this channel. FameX staff can see it on the website as well. Closing the ticket locks the channel. It is not deleted.`,
          color: 0xc6ff3d,
          footer: { text: "FameX ticket" },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 4, label: "Close ticket", custom_id: "fx-close" },
            { type: 2, style: 2, label: "Reopen", custom_id: "fx-reopen" },
          ],
        },
      ],
    },
    { users: [input.discordId] },
  );
  return { ticketId: ticket.id, channelId: channel.id };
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

async function ticketActorCanClose(ticketUserId: string, actorId: string, roleIds: string[]) {
  if (roleIds.some((id) => STAFF_ROLE_IDS.includes(id))) return true;
  const user = await prisma.user.findUnique({ where: { id: ticketUserId }, select: { discordId: true } });
  return user?.discordId === actorId;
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
  const name = channel.name?.replace(/^closed-/, "") ?? "ticket";
  await fetch(`https://discord.com/api/v10/channels/${channelId}`, {
    method: "PATCH",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ permission_overwrites: overwrites, name: locked ? `closed-${name}`.slice(0, 100) : name }),
  });
}

export async function closeDiscordTicket(channelId: string, actorId: string, roleIds: string[]) {
  const ticket = await prisma.ticket.findUnique({ where: { discordChannelId: channelId } });
  if (!ticket || ticket.status === "closed") return "That ticket is already closed.";
  if (!(await ticketActorCanClose(ticket.userId, actorId, roleIds))) return "Only the person who opened this ticket, or FameX staff, can close it.";
  await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "closed" } });
  await setDiscordTicketLock(channelId, true);
  await discordBotPost(channelId, { embeds: [{ title: "Ticket closed", description: "This channel stays here so the conversation is kept. Staff can reopen it.", color: 0xc6ff3d }] });
  return "";
}

export async function reopenDiscordTicket(channelId: string, roleIds: string[]) {
  if (!roleIds.some((id) => STAFF_ROLE_IDS.includes(id))) return "Only FameX staff can reopen a ticket.";
  const ticket = await prisma.ticket.findUnique({ where: { discordChannelId: channelId } });
  if (!ticket) return "This channel is not a FameX ticket.";
  await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "open" } });
  await setDiscordTicketLock(channelId, false);
  await discordBotPost(channelId, { embeds: [{ title: "Ticket reopened", description: "You can reply in this channel again.", color: 0xc6ff3d }] });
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
