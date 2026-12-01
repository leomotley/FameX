const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const BRANDS: Array<[RegExp, string]> = [
  [/\binstagram\b/gi, "Instagram"],
  [/\byoutube\b/gi, "YouTube"],
  [/\btiktok\b/gi, "TikTok"],
  [/\bfacebook\b/gi, "Facebook"],
  [/\btelegram\b/gi, "Telegram"],
  [/\btwitter\b/gi, "Twitter"],
  [/\bspotify\b/gi, "Spotify"],
  [/\bdiscord\b/gi, "Discord"],
  [/\btwitch\b/gi, "Twitch"],
  [/\blinkedin\b/gi, "LinkedIn"],
  [/\bwhatsapp\b/gi, "WhatsApp"],
  [/\bsnapchat\b/gi, "Snapchat"],
  [/\bthreads\b/gi, "Threads"],
  [/\breddit\b/gi, "Reddit"],
  [/\bpinterest\b/gi, "Pinterest"],
  [/\bsoundcloud\b/gi, "SoundCloud"],
  [/\bkick\b/gi, "Kick"],
  [/\bgoogle\b/gi, "Google"],
];

const SHORT: Record<string, string> = {
  ig: "Instagram",
  yt: "YouTube",
  fb: "Facebook",
  tt: "TikTok",
  tg: "Telegram",
  tw: "Twitter",
};

const PRODUCTS = ["followers", "likes", "views", "comments", "members", "subscribers", "shares", "impressions", "mentions", "visits", "reach", "saves", "story views", "stories", "watchtime", "reactions"];
const SHAPES = ["profile", "page", "channel", "reel", "reels", "video", "videos", "post", "posts", "live", "story"];

const JUNK =
  /\b(own service|cheapest|cheap|most selling|always working|real looking|high quality|less drop|no refill|low drop|premium|guaranteed|fastest|best|vip|newly arrived|costum|custom list|quality good|old acc|old account|quality|nr|wow|instant|working|hq|fast|slow|good|mix|mixed|any type|etc|services|service)\b/gi;

function decodeEntities(value: string) {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, body: string) => {
    if (body.startsWith("#")) {
      const code = body[1] === "x" || body[1] === "X" ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[body.toLowerCase()] ?? "";
  });
}

function stripMarks(value: string) {
  return value
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\p{Regional_Indicator}/gu, "")
    .replace(/[\uFE0E\uFE0F\u200D\u20E3]/g, "")
    .replace(/[★☆✦✧✩✪✫✬✭✮✯✰※•·]/g, "");
}

function withBrands(value: string) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  const sentence = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return BRANDS.reduce((text, [pattern, name]) => text.replace(pattern, name), sentence);
}

function expandShort(value: string) {
  return value.replace(/\b(ig|yt|fb|tt|tg|tw)\b/gi, (token) => SHORT[token.toLowerCase()] ?? token);
}

const regions = new Intl.DisplayNames(["en-GB"], { type: "region" });
const regionNames = new Set<string>();
for (const first of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  for (const second of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    const code = `${first}${second}`;
    const name = regions.of(code);
    if (name && name.toUpperCase() !== code) regionNames.add(name.toLowerCase());
  }
}

function regionName(flag: string) {
  const code = [...flag].map((char) => String.fromCharCode((char.codePointAt(0) ?? 0) - 0x1f1e6 + 65)).join("");
  const name = regions.of(code);
  return name && name !== code ? name : "";
}

function spellCountry(value: string) {
  const key = value.replace(/\./g, "").replace(/\s+/g, "").toLowerCase();
  if (key === "uk" || key === "gb") return regions.of("GB") ?? "United Kingdom";
  if (key === "us" || key === "usa") return regions.of("US") ?? "United States";
  if (key === "uae") return regions.of("AE") ?? "United Arab Emirates";
  if (key === "turkey" || key === "turkiye") return regions.of("TR") ?? "Türkiye";
  return value.replace(/\./g, "").replace(/\s+/g, " ").trim();
}

function knownCountry(value: string) {
  const spelled = spellCountry(value);
  return regionNames.has(spelled.toLowerCase()) ? spelled : "";
}

function countriesIn(raw: string) {
  const decoded = decodeEntities(raw);
  const found: string[] = [];
  decoded.replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, (flag) => {
    const name = regionName(flag);
    if (name) found.push(name);
    return " ";
  });
  for (const match of decoded.matchAll(/\[([^\]]+)\]/g)) {
    const inner = stripMarks(match[1])
      .replace(/\b(own service|worldwide|targeted|global|max|ww)\b/gi, " ")
      .replace(/\d+(?:\.\d+)?\s*[kmb].*/i, "")
      .replace(/\s+/g, " ")
      .trim();
    const country = knownCountry(inner);
    if (country) found.push(country);
  }
  return [...new Set(found)];
}

function baseText(raw: string) {
  return expandShort(stripMarks(decodeEntities(raw)).replace(/\binstragram\b/gi, "Instagram").replace(/\binstgram\b/gi, "Instagram"))
    .replace(/\s*&\s*/g, " and ")
    .replace(/[\[\]|/,_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function speedLine(text: string) {
  const match = text.match(/(\d+(?:\.\d+)?)\s*([kmb])\s*(?:\/|per\s+)?\s*(d(?:ay)?|h(?:r|our)?)\b/i);
  if (!match) return "";
  const unit = match[2].toLowerCase();
  const scale = unit === "m" ? 1_000_000 : unit === "b" ? 1_000_000_000 : 1000;
  const amount = Math.round(Number(match[1]) * scale);
  const period = match[3].toLowerCase().startsWith("h") ? "an hour" : "a day";
  return `Up to ${amount.toLocaleString("en-GB")} ${period}`;
}

function refillLine(text: string) {
  const match = text.match(/\br\s*(\d{1,4})\b/i);
  if (!match) return "";
  const days = Number(match[1]);
  if (!days || days > 3650) return "";
  return days === 1 ? "Refill for 1 day" : `Refill for ${days} days`;
}

export const featuredServices: { id: number; name: string; platform: string; offering: string }[] = [
  { id: 7834, name: "Instagram followers", platform: "Instagram", offering: "Followers" },
  { id: 1450, name: "Instagram likes", platform: "Instagram", offering: "Likes" },
  { id: 5702, name: "Instagram views", platform: "Instagram", offering: "Views" },
  { id: 6087, name: "Instagram comments", platform: "Instagram", offering: "Comments" },
  { id: 6079, name: "TikTok followers", platform: "TikTok", offering: "Followers" },
  { id: 6203, name: "TikTok likes", platform: "TikTok", offering: "Likes" },
  { id: 4551, name: "TikTok live shares", platform: "TikTok", offering: "Shares" },
  { id: 5980, name: "TikTok views", platform: "TikTok", offering: "Views" },
  { id: 7535, name: "TikTok comments", platform: "TikTok", offering: "Comments" },
  { id: 5995, name: "YouTube likes", platform: "YouTube", offering: "Likes" },
  { id: 7657, name: "YouTube views", platform: "YouTube", offering: "Views" },
  { id: 7662, name: "YouTube comments", platform: "YouTube", offering: "Comments" },
  { id: 6254, name: "YouTube subscribers", platform: "YouTube", offering: "Subscribers" },
  { id: 6191, name: "X followers", platform: "Twitter", offering: "Followers" },
  { id: 4470, name: "X likes", platform: "Twitter", offering: "Likes" },
  { id: 7831, name: "X views", platform: "Twitter", offering: "Views" },
  { id: 4474, name: "X retweets", platform: "Twitter", offering: "Retweets" },
  { id: 1642, name: "X comments", platform: "Twitter", offering: "Comments" },
  { id: 4538, name: "Facebook likes", platform: "Facebook", offering: "Likes" },
  { id: 3671, name: "Facebook views", platform: "Facebook", offering: "Views" },
  { id: 4233, name: "Facebook page followers", platform: "Facebook", offering: "Page followers" },
  { id: 4402, name: "Facebook profile followers", platform: "Facebook", offering: "Profile followers" },
  { id: 3824, name: "Facebook comments", platform: "Facebook", offering: "Comments" },
  { id: 7460, name: "Facebook shares", platform: "Facebook", offering: "Shares" },
  { id: 6243, name: "Facebook love reactions", platform: "Facebook", offering: "Love reactions" },
  { id: 6245, name: "Facebook haha reactions", platform: "Facebook", offering: "Haha reactions" },
  { id: 6246, name: "Facebook sad reactions", platform: "Facebook", offering: "Sad reactions" },
  { id: 6247, name: "Facebook care reactions", platform: "Facebook", offering: "Care reactions" },
  { id: 6248, name: "Facebook angry reactions", platform: "Facebook", offering: "Angry reactions" },
  { id: 6350, name: "Telegram members", platform: "Telegram", offering: "Members" },
  { id: 3174, name: "Telegram votes", platform: "Telegram", offering: "Votes" },
  { id: 6164, name: "Telegram reactions", platform: "Telegram", offering: "Reactions" },
  { id: 6559, name: "Telegram story views", platform: "Telegram", offering: "Story views" },
  { id: 6584, name: "Telegram polls", platform: "Telegram", offering: "Polls" },
];

const featuredById = new Map(featuredServices.map((item, index) => [item.id, { ...item, index }]));

export function featuredService(id: number) {
  return featuredById.get(id);
}

export function featuredServiceIds() {
  return featuredServices.map((item) => item.id);
}

export function catalogueCopy(raw: string) {
  const text = baseText(raw);
  const lower = text.toLowerCase();
  const platform =
    BRANDS.find(([pattern]) => {
      pattern.lastIndex = 0;
      return pattern.test(text);
    })?.[1] ?? "Other";
  const product =
    PRODUCTS.find((item) => lower.includes(item)) ||
    (/\bfollowers?\b/.test(lower) ? "followers" : "") ||
    (/\blik(?:e|es)\b/.test(lower) ? "likes" : "") ||
    (/\bviews?\b/.test(lower) ? "views" : "") ||
    (/\bcomments?\b/.test(lower) ? "comments" : "") ||
    (/\bmembers?\b/.test(lower) ? "members" : "") ||
    (/\bsubscribers?\b/.test(lower) ? "subscribers" : "");
  const shape = SHAPES.find((item) => new RegExp(`\\b${item}\\b`, "i").test(lower)) ?? "";
  const offering = [shape, product].filter(Boolean).join(" ");
  const words = [platform === "Other" ? "" : platform, offering].filter(Boolean);
  const fallback = text
    .replace(JUNK, " ")
    .replace(/\b(ww|worldwide|targeted)\b/gi, " ")
    .replace(/\br\s*\d+\b/gi, " ")
    .replace(/\d+(?:\.\d+)?\s*[kmb]\s*(?:\/|per\s+)?\s*d(?:ay)?\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const named = withBrands((words.length > 0 ? words.join(" ") : fallback).toLowerCase()) || "Service";
  const country = countriesIn(raw)[0] ?? "";
  const name = country ? `${named} in ${country}` : named;
  const detail = [speedLine(text), refillLine(text)].filter(Boolean).join(". ");
  const offeringLabel = offering ? offering.charAt(0).toUpperCase() + offering.slice(1) : "Other";
  return { name, detail, platform, offering: offeringLabel };
}

const PLATFORM_RANK = ["Instagram", "TikTok", "YouTube", "Twitter", "Facebook", "Snapchat", "Telegram", "Spotify", "Threads", "Discord", "Twitch", "WhatsApp", "LinkedIn", "Reddit", "Pinterest", "SoundCloud", "Kick", "Google"];
const OFFERING_RANK = ["followers", "likes", "views", "subscribers", "comments", "shares", "saves", "reactions", "members"];

function listedRank(list: string[], value: string) {
  const index = list.indexOf(value);
  return index < 0 ? list.length : index;
}

function offeringRank(offering: string) {
  const value = offering.toLowerCase();
  const index = OFFERING_RANK.findIndex((item) => value === item || value.endsWith(` ${item}`));
  return index < 0 ? OFFERING_RANK.length : index;
}

export function compareCatalogue<T extends { platform: string; offering: string; name: string }>(a: T, b: T) {
  const left = "providerServiceId" in a ? featuredById.get(Number((a as { providerServiceId?: number }).providerServiceId))?.index : undefined;
  const right = "providerServiceId" in b ? featuredById.get(Number((b as { providerServiceId?: number }).providerServiceId))?.index : undefined;
  if (left != null && right != null && left !== right) return left - right;
  const platform = listedRank(PLATFORM_RANK, a.platform) - listedRank(PLATFORM_RANK, b.platform);
  if (platform) return platform;
  const offering = offeringRank(a.offering) - offeringRank(b.offering);
  if (offering) return offering;
  const geo = Number(/\sin\s/i.test(a.name)) - Number(/\sin\s/i.test(b.name));
  if (geo) return geo;
  return a.name.localeCompare(b.name, "en-GB");
}

export function serviceHeadings(items: { name: string; detail: string; providerServiceId: number }[]) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item.name, (counts.get(item.name) ?? 0) + 1);
  const first = items.map((item) => {
    if ((counts.get(item.name) ?? 0) < 2) return item.name;
    const extra = item.detail.replace(/\.\s+/g, ", ").replace(/\.$/, "").trim();
    if (!extra) return `${item.name} #${item.providerServiceId}`;
    return `${item.name}, ${extra.charAt(0).toLowerCase()}${extra.slice(1)}`;
  });
  const tally = new Map<string, number>();
  for (const heading of first) tally.set(heading, (tally.get(heading) ?? 0) + 1);
  return first.map((heading, index) => ((tally.get(heading) ?? 0) > 1 ? `${heading} #${items[index].providerServiceId}` : heading));
}

export function comparePlatforms(a: string, b: string) {
  const rank = listedRank(PLATFORM_RANK, a) - listedRank(PLATFORM_RANK, b);
  return rank || a.localeCompare(b, "en-GB");
}

export function catalogueCategory(raw: string) {
  const text = baseText(raw)
    .replace(JUNK, " ")
    .replace(/\b(ww|targeted|dashboard|dashboards)\b/gi, " ")
    .replace(/\b\d+\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const named = withBrands(text.toLowerCase());
  if (!named || named.length < 3 || /^(and|or|the|for|with)$/i.test(named)) return "Services";
  return named;
}
