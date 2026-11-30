import "server-only";
import { ActivityType, Client, Events, GatewayIntentBits } from "discord.js";
import { discordConfig, registerDiscordCommands } from "./discord";
import { publishLoyaltyBoard, publishServerRules } from "./discord-role-board";
import { publishDiscordHome } from "./discord-home";
import { FAMEX_GUILD_ID, syncDiscordBooster, syncDiscordRoles } from "./discord-roles";
import { closeTicketChannel, importOpenTicketChannels, importTicketChannel, recordTicketChannelMessage } from "./discord-tickets";

declare global {
  // eslint-disable-next-line no-var
  var __famexDiscordPresence: Client | undefined;
  // eslint-disable-next-line no-var
  var __famexDiscordTimer: ReturnType<typeof setInterval> | undefined;
}

function applyPresence(client: Client) {
  client.user?.setPresence({
    status: "online",
    activities: [{ name: "Custom Status", type: ActivityType.Custom, state: "famex.media" }],
  });
}

export function discordClient() {
  return globalThis.__famexDiscordPresence;
}

function watchGuild(client: Client) {
  void syncDiscordRoles(client).catch((error: Error) => console.error("Discord role sync failed:", error.message));
  void publishLoyaltyBoard(client).catch((error: Error) => console.error("Discord level board failed:", error.message));
  void publishServerRules(client).catch((error: Error) => console.error("Discord rules failed:", error.message));
  void publishDiscordHome(client).catch((error: Error) => console.error("Discord home failed:", error.message));
  void importOpenTicketChannels(client).catch((error: Error) => console.error("Discord ticket import failed:", error.message));
  const timer = setInterval(() => {
    void syncDiscordRoles(client).catch((error: Error) => console.error("Discord role sync failed:", error.message));
    void publishLoyaltyBoard(client).catch((error: Error) => console.error("Discord level board failed:", error.message));
    void publishServerRules(client).catch((error: Error) => console.error("Discord rules failed:", error.message));
    void publishDiscordHome(client).catch((error: Error) => console.error("Discord home failed:", error.message));
  }, 15 * 60 * 1000);
  timer.unref?.();
  globalThis.__famexDiscordTimer = timer;
}

export async function stopDiscordPresence() {
  if (globalThis.__famexDiscordTimer) clearInterval(globalThis.__famexDiscordTimer);
  globalThis.__famexDiscordTimer = undefined;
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

  const loggedIn = await login(token, [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]);
  if (!loggedIn) await login(token, [GatewayIntentBits.Guilds]);
}

async function login(token: string, intents: GatewayIntentBits[]) {
  const client = new Client({
    intents,
    presence: {
      status: "online",
      activities: [{ name: "Custom Status", type: ActivityType.Custom, state: "famex.media" }],
    },
  });

  client.once(Events.ClientReady, () => {
    applyPresence(client);
    console.log(`Discord presence online as ${client.user?.tag ?? "bot"}`);
    void registerDiscordCommands().then((result) => {
      if (!result.ok) console.error("Discord commands were not registered:", result.error);
    });
    if (intents.includes(GatewayIntentBits.GuildMembers)) watchGuild(client);
  });
  client.on(Events.GuildMemberUpdate, (_previous, member) => {
    if (member.guild.id !== FAMEX_GUILD_ID) return;
    void syncDiscordBooster(member.id);
  });
  client.on(Events.ChannelCreate, (channel) => {
    void (async () => {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      await importTicketChannel(channel);
    })();
  });
  client.on(Events.ChannelDelete, (channel) => {
    void closeTicketChannel(channel.id);
  });
  client.on(Events.MessageCreate, (message) => {
    void recordTicketChannelMessage(message);
  });
  client.on("error", (error) => {
    console.error("Discord presence error:", error.message);
  });

  globalThis.__famexDiscordPresence = client;
  try {
    await client.login(token);
    return true;
  } catch (error) {
    client.destroy();
    globalThis.__famexDiscordPresence = undefined;
    console.error("Discord presence login failed:", error instanceof Error ? error.message : "login failed");
    return false;
  }
}
