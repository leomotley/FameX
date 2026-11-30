import "server-only";
import { ChannelType, type Client, EmbedBuilder } from "discord.js";
import { formatPence } from "./format";
import { LOYALTY_LEVELS, type LoyaltyLevel } from "./loyalty-levels";
import { FAMEX_GUILD_ID } from "./discord-roles";

const LEVEL_CHANNEL_ID = "1191797774908403883";
const LEVEL_MESSAGE_ID = "1576945246191878246";
const RULES_CHANNEL_ID = "1191797694532948098";
const MARKER = "FameX levels";
const RULES_MARKER = "FameX rules";

function percent(bps: number) {
  if (bps <= 0) return "0%";
  const value = bps / 100;
  return `${Number.isInteger(value) ? value : value}%`;
}

function multiplier(milli: number) {
  const value = milli / 1000;
  return `x${Number.isInteger(value) ? value : value}`;
}

function requirement(level: LoyaltyLevel) {
  if (level.minPence <= 0) return `${formatPence(0)} topped up`;
  if (level.minPence <= 1) return "Any top-up";
  return `${formatPence(level.minPence)}+ topped up`;
}

function roleMention(roles: Map<string, string>, level: { discordName: string; name: string }) {
  const id = roles.get(level.discordName);
  return id ? `<@&${id}>` : `**${level.name}**`;
}

function levelValue(roles: Map<string, string>, level: LoyaltyLevel) {
  const lines = [
    roleMention(roles, level),
    requirement(level),
    `${percent(level.discountBps)} off every order · ${multiplier(level.rewardMilli)} daily rewards`,
    `${level.support} support`,
  ];
  if (level.channel) lines.push(`${level.channel} channel`);
  if (level.earlyAccess) lines.push("Early access to new services");
  if (level.monthlyBps > 0) lines.push(`${percent(level.monthlyBps)} monthly bonus`);
  if (level.customRates) lines.push("Custom rates on request");
  return lines.join("\n");
}

function boardEmbed(roles: Map<string, string>) {
  return new EmbedBuilder()
    .setColor(0xc6ff3d)
    .setTitle("Six levels of status")
    .setDescription("Your level is set by lifetime top-ups. It never goes down. Orders and refunds do not change it. This channel explains the roles. It is not a shop.")
    .addFields(
      LOYALTY_LEVELS.map((level, index) => ({
        name: `${index + 1} / 6 · ${level.name}`,
        value: levelValue(roles, level).slice(0, 1024),
      })),
    )
    .addFields(
      { name: "Owner", value: `${roleMention(roles, { discordName: "owner", name: "Owner" })}\nRuns FameX.` },
      { name: "Admin", value: `${roleMention(roles, { discordName: "admin", name: "Admin" })}\nFameX staff.` },
      { name: "Helper", value: `${roleMention(roles, { discordName: "helper", name: "Helper" })}\nHelps look after the server. 6% off every order and x2 daily rewards when that is higher than their level.` },
      { name: "Reseller", value: `${roleMention(roles, { discordName: "reseller", name: "Reseller" })}\nApproved reseller.` },
      { name: "Server Booster", value: `${roleMention(roles, { discordName: "server booster", name: "Server Booster" })}\n4% off every order and x1.5 daily rewards while you boost the server.` },
      { name: "Bot", value: `${roleMention(roles, { discordName: "bot", name: "Bot" })}\nOfficial bots.` },
      { name: "Untrustworthy", value: `${roleMention(roles, { discordName: "untrustworthy", name: "Untrustworthy" })}\nThe FameX account is suspended.` },
      {
        name: "How it works",
        value: "Every pound added to your balance counts. Benefits start the moment a top-up lands. FameX gives you the role for the level you have reached. A Server Boost adds 4% off and x1.5 daily rewards when that is higher than your level. A Helper gets 6% off and x2 daily rewards when that is higher than their level.",
      },
    )
    .setFooter({ text: MARKER });
}

export async function publishLoyaltyBoard(client: Client) {
  if (!client.isReady() || !client.user) return;
  const guild = await client.guilds.fetch(FAMEX_GUILD_ID).catch(() => null);
  if (!guild) return;
  await guild.roles.fetch().catch(() => null);
  const roles = new Map<string, string>();
  for (const role of guild.roles.cache.values()) {
    roles.set(role.name.toLowerCase().replace(/\s+/g, " ").trim(), role.id);
  }
  const channel = await client.channels.fetch(LEVEL_CHANNEL_ID).catch(() => null);
  if (!channel || channel.type === ChannelType.DM || !channel.isTextBased() || !("messages" in channel)) return;
  const embed = boardEmbed(roles);
  const next = JSON.stringify(embed.toJSON());
  const current = await channel.messages.fetch(LEVEL_MESSAGE_ID).catch(() => null);
  if (!current) {
    console.error("Discord level board message was not found");
    return;
  }
  if (JSON.stringify(current.embeds[0]?.toJSON()) !== next) {
    await current.edit({ embeds: [embed], allowedMentions: { parse: [] } });
    console.log("Discord level board updated");
  }
}

function rulesEmbed() {
  return new EmbedBuilder()
    .setColor(0xc6ff3d)
    .setTitle("Server rules")
    .setDescription("Keep the server useful for everyone.")
    .addFields(
      { name: "Not a marketplace", value: "Do not buy, sell, trade, or advertise in this server. That includes accounts, invites, and engagement." },
      { name: "Be decent", value: "No spam, no pile-ons, and no sharing someone else's account." },
      { name: "Keep business off the chat", value: "Use a ticket for account help. Do not ask members to fulfil requests in chat, and do not post catalogues here." },
      {
        name: "Follow Discord's Terms of Service",
        value: "This server complies with the Discord Terms of Service.\nhttps://discord.com/terms",
      },
    )
    .setFooter({ text: RULES_MARKER });
}

export async function publishServerRules(client: Client) {
  if (!client.isReady() || !client.user) return;
  const channel = await client.channels.fetch(RULES_CHANNEL_ID).catch(() => null);
  if (!channel || channel.type === ChannelType.DM || !channel.isTextBased() || !channel.isSendable()) return;
  const embed = rulesEmbed();
  const next = JSON.stringify(embed.toJSON());
  const recent = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  const matches = recent?.filter((message) => message.author.id === client.user?.id && message.embeds.some((item) => item.footer?.text === RULES_MARKER));
  const current = matches?.first();
  if (!current) {
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    console.log("Discord rules posted");
    return;
  }
  if (JSON.stringify(current.embeds[0]?.toJSON()) !== next) {
    await current.edit({ embeds: [embed], allowedMentions: { parse: [] } });
    console.log("Discord rules updated");
  }
  for (const extra of matches?.filter((message) => message.id !== current.id).values() ?? []) {
    await extra.delete().catch(() => undefined);
  }
}
