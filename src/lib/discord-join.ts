import "server-only";
import { discordConfig } from "./discord";
import { FAMEX_GUILD_ID } from "./discord-roles";

const INVITE_CHANNEL_ID = "1191797694532948098";
let inviteUrl = "";

export async function joinFamexServer(discordUserId: string, accessToken: string | null | undefined) {
  if (!discordUserId || !accessToken) return;
  const config = await discordConfig();
  if (!config.token) return;
  const response = await fetch(`https://discord.com/api/v10/guilds/${FAMEX_GUILD_ID}/members/${discordUserId}`, {
    method: "PUT",
    headers: { Authorization: `Bot ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ access_token: accessToken }),
  });
  if (response.ok || response.status === 204) return;
  console.error("Discord server join failed:", response.status);
}

export async function famexInviteUrl() {
  if (inviteUrl) return inviteUrl;
  const config = await discordConfig();
  if (!config.token) return "";
  const response = await fetch(`https://discord.com/api/v10/channels/${INVITE_CHANNEL_ID}/invites`, {
    method: "POST",
    headers: { Authorization: `Bot ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ max_age: 0, max_uses: 0 }),
  });
  if (!response.ok) return "";
  const body = (await response.json()) as { code?: string };
  if (!body.code) return "";
  inviteUrl = `https://discord.gg/${body.code}`;
  return inviteUrl;
}
