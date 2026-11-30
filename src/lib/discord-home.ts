import { ChannelType, type Client, type TextChannel } from "discord.js";
import { prisma } from "./db";

const COLOUR = 0xc6ff3d;
const FAMEX_GUILD_ID = "1191795741342048357";
const TICKETS_CHANNEL_ID = "1191803685420937216";

type Guide = {
  name: string;
  topic: string;
  marker: string;
  title: string;
  description: string;
  fields: { name: string; value: string }[];
  components?: unknown[];
};

const GUIDES: Guide[] = [
  {
    name: "welcome",
    topic: "Start here",
    marker: "FameX welcome",
    title: "Welcome to FameX",
    description: "This is the FameX customer server for account help, updates, and loyalty. Your account lives on [famex.media](https://famex.media).",
    fields: [
      { name: "New here", value: "Create an account on the website, then connect Discord from the account page so this server and the bot know it is you." },
      { name: "Read next", value: "<#{{how}}>\n<#{{bot}}>\n<#1191797694532948098>\n<#1191797774908403883>" },
      { name: "Need a person", value: "Open a ticket in <#1191803685420937216>. Staff reply in that channel and on the website. Do not buy or sell anything in chat." },
    ],
  },
  {
    name: "how-famex-works",
    topic: "Account, balance, loyalty, and support",
    marker: "FameX guide",
    title: "How FameX works",
    description: "FameX accounts, balances, and support are handled on the website. This server is for help and updates. Nothing is bought or sold in Discord.",
    fields: [
      { name: "1. Account", value: "Sign up at [famex.media](https://famex.media/sign-up). Connect Discord from Account so your role and tickets stay in step." },
      { name: "2. Balance", value: "Funds are added on the website. When a top-up is approved, a connected Discord account gets a direct message." },
      { name: "3. Loyalty", value: "Lifetime top-ups set your level. The level never drops. Benefits are listed in <#1191797774908403883> and on [famex.media/loyalty](https://famex.media/loyalty)." },
      { name: "4. Referrals", value: "Your link is on the Referrals page. When someone you invite adds funds and that top-up is approved, you receive 5% of that amount as balance." },
      { name: "5. Support", value: "Use the buttons in <#1191803685420937216>. Staff reply there. Do not ask members to fulfil anything in chat." },
    ],
  },
  {
    name: "using-the-bot",
    topic: "FameX bot commands",
    marker: "FameX bot",
    title: "Using the FameX bot",
    description: "Connect Discord from your FameX account first. These commands are for your account and for support. Purchases are not taken in Discord.",
    fields: [
      { name: "Your account", value: "`/balance` shows your balance and level.\n`/daily` claims today's reward.\n`/connect` explains how to link Discord from your FameX account." },
      { name: "Support", value: "`/ticket` opens a private numbered ticket.\n`/tickets` lists your latest tickets.\nYou can also choose a topic in <#1191803685420937216>. Anyone in the ticket can close it." },
      { name: "What the bot tells you", value: "If Discord is connected, FameX sends you a direct message about your own balance, a referral credit, a new loyalty level, or a staff reply. These are one-to-one messages about your account, not announcements." },
      { name: "Not for sale", value: "Do not use the bot, or this server, to buy, sell, or advertise engagement. That includes members, invites, votes, and anything similar." },
    ],
  },
];

const TICKET_PANEL = {
  title: "Talk to FameX",
  description: "Choose a topic below. A private numbered ticket opens straight away. Anyone in that channel can close it, and the same thread is on your FameX account.",
  fields: [
    { name: "Order", value: "A live order, a refill, or a result that looks wrong." },
    { name: "Payment", value: "A top-up that has not landed, or a balance question." },
    { name: "Account", value: "Sign-in, Discord connect, or a loyalty question." },
    { name: "Something else", value: "Anything that is not covered above." },
  ],
  components: [
    {
      type: 1,
      components: [
        {
          type: 3,
          custom_id: "fx-ticket-open",
          placeholder: "Choose a topic",
          options: [
            { label: "Order", value: "order", description: "A live order, a refill, or a result that looks wrong" },
            { label: "Payment", value: "payment", description: "A top-up that has not landed, or a balance question" },
            { label: "Account", value: "account", description: "Sign-in, Discord connect, or a loyalty question" },
            { label: "Something else", value: "other", description: "Anything that is not covered above" },
          ],
        },
      ],
    },
  ],
};

function filled(guide: Guide, ids: Record<string, string>) {
  const swap = (value: string) => value.replaceAll("{{how}}", ids["how-famex-works"] ?? "").replaceAll("{{bot}}", ids["using-the-bot"] ?? "");
  return {
    title: guide.title,
    description: swap(guide.description),
    color: COLOUR,
    fields: guide.fields.map((field) => ({ name: field.name, value: swap(field.value) })),
    footer: { text: guide.marker },
  };
}

async function upsertEmbed(channel: TextChannel, marker: string, payload: { embeds: unknown[]; components?: unknown[] }) {
  const recent = await channel.messages.fetch({ limit: 30 }).catch(() => null);
  const matches = recent?.filter((message) => message.author.id === channel.client.user?.id && message.embeds.some((item) => item.footer?.text === marker));
  if (!matches || matches.size === 0) {
    await channel.send({ embeds: payload.embeds as never, components: (payload.components ?? []) as never, allowedMentions: { parse: [] } });
    return;
  }
  for (const current of matches.values()) {
    await current.edit({ embeds: payload.embeds as never, components: (payload.components ?? []) as never, allowedMentions: { parse: [] } });
  }
}

export async function publishDiscordHome(client: Client) {
  if (!client.isReady()) return;
  const guild = await client.guilds.fetch(FAMEX_GUILD_ID).catch(() => null);
  if (!guild) return;
  const channels = await guild.channels.fetch().catch(() => null);
  if (!channels) return;
  let category = channels.find((channel) => channel?.type === ChannelType.GuildCategory && channel.name.toLowerCase() === "guides");
  if (!category) {
    category = await guild.channels.create({ name: "Guides", type: ChannelType.GuildCategory, position: 2 }).catch(() => null);
  }
  if (!category || category.type !== ChannelType.GuildCategory) return;
  const ids: Record<string, string> = {};
  for (const guide of GUIDES) {
    let channel = channels.find((item) => item?.type === ChannelType.GuildText && item.name === guide.name);
    if (!channel) {
      channel = await guild.channels.create({ name: guide.name, type: ChannelType.GuildText, parent: category.id, topic: guide.topic }).catch(() => null);
    }
    if (!channel || channel.type !== ChannelType.GuildText) continue;
    ids[guide.name] = channel.id;
    if (channel.parentId !== category.id) await channel.setParent(category.id, { lockPermissions: false }).catch(() => undefined);
    if (channel.topic !== guide.topic) await channel.setTopic(guide.topic).catch(() => undefined);
  }
  for (const guide of GUIDES) {
    const channel = channels.find((item) => item?.id === ids[guide.name]) ?? (await client.channels.fetch(ids[guide.name]).catch(() => null));
    if (!channel || channel.type !== ChannelType.GuildText) continue;
    await upsertEmbed(channel, guide.marker, { embeds: [filled(guide, ids)] });
  }
  const tickets = await client.channels.fetch(TICKETS_CHANNEL_ID).catch(() => null);
  if (tickets && tickets.type === ChannelType.GuildText) {
    await upsertEmbed(tickets, "FameX tickets", { embeds: [{ ...TICKET_PANEL, color: COLOUR, footer: { text: "FameX tickets" } }], components: TICKET_PANEL.components });
  }
}

export async function publishDiscordHomeRest() {
  const settings = await prisma.setting.findUnique({ where: { id: "default" } });
  const token = settings?.discordBotToken.trim() || "";
  if (!token) throw new Error("no bot token");
  const headers = { Authorization: `Bot ${token}`, "Content-Type": "application/json" };
  const me = (await fetch("https://discord.com/api/v10/users/@me", { headers }).then((response) => response.json())) as { id?: string };
  const existing = (await fetch(`https://discord.com/api/v10/guilds/${FAMEX_GUILD_ID}/channels`, { headers }).then((response) => response.json())) as {
    id: string;
    name: string;
    type: number;
    parent_id?: string | null;
  }[];
  let category = existing.find((channel) => channel.type === 4 && channel.name.toLowerCase() === "guides");
  if (!category) {
    const created = await fetch(`https://discord.com/api/v10/guilds/${FAMEX_GUILD_ID}/channels`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "Guides", type: 4, position: 2 }),
    });
    if (!created.ok) throw new Error(`category ${created.status} ${(await created.text()).slice(0, 180)}`);
    category = (await created.json()) as { id: string; name: string; type: number };
  }
  async function ensureText(name: string, topic: string) {
    let channel = existing.find((item) => item.type === 0 && item.name === name);
    if (!channel) {
      const created = await fetch(`https://discord.com/api/v10/guilds/${FAMEX_GUILD_ID}/channels`, {
        method: "POST",
        headers,
        body: JSON.stringify({ name, type: 0, parent_id: category?.id, topic }),
      });
      if (!created.ok) throw new Error(`channel ${name} ${created.status} ${(await created.text()).slice(0, 180)}`);
      channel = (await created.json()) as { id: string; name: string; type: number };
      existing.push(channel);
    }
    return channel.id;
  }
  async function upsert(channelId: string, marker: string, embeds: unknown[], components: unknown[] = []) {
    const messages = (await fetch(`https://discord.com/api/v10/channels/${channelId}/messages?limit=30`, { headers }).then((response) => response.json())) as {
      id: string;
      author?: { id?: string };
      embeds?: { footer?: { text?: string } }[];
    }[];
    const matches = Array.isArray(messages) ? messages.filter((message) => message.author?.id === me.id && message.embeds?.some((item) => item.footer?.text === marker)) : [];
    const body = JSON.stringify({ embeds, components, allowed_mentions: { parse: [] } });
    if (matches.length === 0) {
      const response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, { method: "POST", headers, body });
      if (!response.ok) throw new Error(`message ${marker} ${response.status} ${(await response.text()).slice(0, 180)}`);
      return;
    }
    for (const current of matches) {
      const response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages/${current.id}`, { method: "PATCH", headers, body });
      if (!response.ok) throw new Error(`message ${marker} ${response.status} ${(await response.text()).slice(0, 180)}`);
    }
  }
  const ids: Record<string, string> = {};
  for (const guide of GUIDES) {
    ids[guide.name] = await ensureText(guide.name, guide.topic);
  }
  for (const guide of GUIDES) {
    await upsert(ids[guide.name], guide.marker, [filled(guide, ids)]);
  }
  await upsert(TICKETS_CHANNEL_ID, "FameX tickets", [{ title: TICKET_PANEL.title, description: TICKET_PANEL.description, color: COLOUR, fields: TICKET_PANEL.fields, footer: { text: "FameX tickets" } }], TICKET_PANEL.components);
  console.log("FameX Discord home published");
}
