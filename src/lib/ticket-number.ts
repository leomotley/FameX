const GUILD_ID = "1191795741342048357";

export function ticketNumberLabel(number: number | null | undefined) {
  if (!number) return "";
  return `#${String(number).padStart(4, "0")}`;
}

export function discordTicketUrl(channelId: string | null | undefined) {
  if (!channelId) return "";
  return `https://discord.com/channels/${GUILD_ID}/${channelId}`;
}
