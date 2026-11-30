import "server-only";
import { ChannelType, type Client, EmbedBuilder } from "discord.js";
import { formatPence } from "./format";
import { LOYALTY_LEVELS, type LoyaltyLevel } from "./loyalty-levels";
import { FAMEX_GUILD_ID } from "./discord-roles";

const LEVEL_CHANNEL_ID = "1191797774908403883";
const LEVEL_MESSAGE_ID = "1576945246191878246";
const RULES_CHANNEL_ID = "1191797694532948098";
const RULES_MESSAGE_ID = "1576946610758226092";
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
    .setDescription("This server is for FameX account help, updates, and loyalty. These rules keep the server inside Discord's Terms of Service and Community Guidelines. Staff can remove messages or access when a rule is broken.")
    .addFields(
      {
        name: "1. Discord's rules come first",
        value: "Follow the [Discord Terms of Service](https://discord.com/terms) and the [Community Guidelines](https://discord.com/guidelines). If Discord does not allow it, it is not allowed here. Do not ask staff to make an exception.",
      },
      {
        name: "2. This is not a marketplace",
        value: "Do not buy, sell, trade, or advertise in this server or in direct messages started from it. That includes accounts, invites, members, votes, servers, currency, and payment methods. No catalogues, prices, or deals in chat.",
      },
      {
        name: "3. No spam, raids, or unsolicited messages",
        value: "No repeated messages, mass mentions, copypasta, or walls of text. Do not post invite links. Do not direct-message members to promote something, ask them to join, boost, vote, or click a link. Report spam to staff. Do not pile on.",
      },
      {
        name: "4. No scams or account theft",
        value: "No phishing, malware, fake giveaways, or impersonation. Never ask for a password, a login code, a card, or a recovery code. FameX staff will not ask for your password. Do not share your own, or anyone else's, account access.",
      },
      {
        name: "5. Be decent",
        value: "No harassment, threats, hate, or sexual content. No slurs and no dogpiling. Do not publish someone's private information, photos, or account. English is preferred so staff can moderate. Debate the point, not the person.",
      },
      {
        name: "6. Account help stays in tickets",
        value: "Balance, sign-in, and account questions go through the buttons in <#1191803685420937216>. Do not ask other members to sort those out in public chat, and do not post personal account details in a public channel.",
      },
      {
        name: "7. Staff and the server",
        value: "Do not impersonate staff, the FameX bot, or another member. Do not argue a moderation decision in public. If you think a mistake was made, open a ticket. Evasion of a removal, or a ban, is a further breach.",
      },
      {
        name: "8. You are responsible for what you post",
        value: "You are responsible for your messages, your name, and your profile. Breaking these rules, or Discord's, can mean a warning, a removed message, or removal from the server. Serious cases are reported to Discord.",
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
  const current = await channel.messages.fetch(RULES_MESSAGE_ID).catch(() => null);
  if (!current) {
    console.error("Discord rules message was not found");
    return;
  }
  if (JSON.stringify(current.embeds[0]?.toJSON()) !== next) {
    await current.edit({ embeds: [embed], allowedMentions: { parse: [] } });
    console.log("Discord rules updated");
  }
}
