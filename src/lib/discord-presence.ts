import "server-only";
import { ActivityType, Client, Events, GatewayIntentBits } from "discord.js";
import { discordConfig } from "./discord";

declare global {
  // eslint-disable-next-line no-var
  var __famexDiscordPresence: Client | undefined;
}

function applyPresence(client: Client) {
  client.user?.setPresence({
    status: "online",
    activities: [{ name: "Custom Status", type: ActivityType.Custom, state: "famex.media" }],
  });
}

export async function stopDiscordPresence() {
  const existing = globalThis.__famexDiscordPresence;
  if (!existing) return;
  existing.destroy();
  globalThis.__famexDiscordPresence = undefined;
}

export async function startDiscordPresence() {
  if (globalThis.__famexDiscordPresence) return;

  const config = await discordConfig();
  const token = config.token.trim();
  if (!token) return;

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
    presence: {
      status: "online",
      activities: [{ name: "Custom Status", type: ActivityType.Custom, state: "famex.media" }],
    },
  });

  client.once(Events.ClientReady, () => {
    applyPresence(client);
    console.log(`Discord presence online as ${client.user?.tag ?? "bot"}`);
  });

  client.on("error", (error) => {
    console.error("Discord presence error:", error.message);
  });

  globalThis.__famexDiscordPresence = client;
  await client.login(token).catch((error: Error) => {
    globalThis.__famexDiscordPresence = undefined;
    console.error("Discord presence login failed:", error.message);
  });
}
