import { prisma } from "./db";

const COLOUR = 0xc6ff3d;

async function botToken() {
  const settings = await prisma.setting.findUnique({ where: { id: "default" }, select: { discordBotToken: true } });
  return (settings?.discordBotToken || process.env.DISCORD_BOT_TOKEN || "").trim();
}

export async function sendDiscordDm(discordId: string, title: string, description: string) {
  const token = await botToken();
  if (!token || !discordId) return;
  const opened = await fetch("https://discord.com/api/v10/users/@me/channels", {
    method: "POST",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ recipient_id: discordId }),
  });
  if (!opened.ok) return;
  const channel = (await opened.json()) as { id?: string };
  if (!channel.id) return;
  await fetch(`https://discord.com/api/v10/channels/${channel.id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      embeds: [{ title, description: description.slice(0, 4000), color: COLOUR }],
      allowed_mentions: { parse: [] },
    }),
  });
}

export function notifyDiscord(discordId: string | null | undefined, title: string, description: string) {
  if (!discordId) return;
  void sendDiscordDm(discordId, title, description).catch(() => undefined);
}

export function notifyUser(userId: string, title: string, description: string) {
  void (async () => {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { discordId: true, banned: true } });
    if (!user?.discordId || user.banned) return;
    await sendDiscordDm(user.discordId, title, description);
  })().catch(() => undefined);
}

export async function discordBotPost(
  channelId: string,
  body: { content?: string; embeds?: unknown[]; components?: unknown[] },
  mentions: { users?: string[] } = {},
) {
  const token = await botToken();
  if (!token) return null;
  const response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      ...body,
      allowed_mentions: { parse: [], users: mentions.users ?? [] },
    }),
  });
  if (!response.ok) return null;
  return (await response.json()) as { id?: string };
}
