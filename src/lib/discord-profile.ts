export function discordAvatarUrl(id: string, avatar: string | null | undefined) {
  if (!id) return "";
  if (avatar) {
    const format = avatar.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${id}/${avatar}.${format}?size=128`;
  }
  try {
    const index = Number((BigInt(id) >> BigInt(22)) % BigInt(6));
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
  } catch {
    return "https://cdn.discordapp.com/embed/avatars/0.png";
  }
}

type DiscordProfile = {
  id: string;
  username?: string;
  global_name?: string | null;
  avatar?: string | null;
  email?: string | null;
  verified?: boolean;
};

export function profileFromDiscord(profile: DiscordProfile) {
  const email = profile.email?.toLowerCase().trim() || "";
  return {
    id: profile.id,
    name: (profile.global_name || profile.username || "Discord").slice(0, 80),
    avatarUrl: discordAvatarUrl(profile.id, profile.avatar),
    email,
    emailVerified: Boolean(profile.verified && email.includes("@")),
  };
}

export async function discordProfileFromToken(accessToken: string) {
  const response = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) return null;
  return profileFromDiscord((await response.json()) as DiscordProfile);
}

export async function discordProfileFromBot(discordId: string, botToken: string) {
  const response = await fetch(`https://discord.com/api/v10/users/${discordId}`, {
    headers: { Authorization: `Bot ${botToken}` },
    cache: "no-store",
  });
  if (!response.ok) return null;
  return profileFromDiscord((await response.json()) as DiscordProfile);
}
