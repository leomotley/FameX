import "server-only";
import { ChannelType, OverwriteType, type Client, type GuildBasedChannel, type Message, type TextChannel, type ThreadChannel } from "discord.js";
import { prisma } from "./db";
import { FAMEX_GUILD_ID } from "./discord-roles";

const TICKET_TOOL_BOT_ID = "557628352828014614";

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
  const ticket = await prisma.ticket.findUnique({ where: { discordChannelId: message.channelId }, select: { id: true, userId: true, status: true } });
  if (!ticket || ticket.status === "closed") return;
  await recordMessage(ticket.id, ticket.userId, message);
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
