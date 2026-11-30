export type LoyaltyLevel = {
  id: string;
  name: string;
  minPence: number;
  discountBps: number;
  rewardMilli: number;
  monthlyBps: number;
  color: string;
  colorLight: string;
  colorTextLight: string;
  icon: string;
  iconLight: string;
  discordName: string;
  perks: string[];
  support: string;
  channel: string;
  earlyAccess: boolean;
  customRates: boolean;
};

export const LOYALTY_LEVELS: LoyaltyLevel[] = [
  {
    id: "member",
    name: "Member",
    minPence: 0,
    discountBps: 0,
    rewardMilli: 1000,
    monthlyBps: 0,
    color: "#A3A3A0",
    colorLight: "#8A8A85",
    colorTextLight: "#6F6F6A",
    icon: "/loyalty/dark/01-member.svg",
    iconLight: "/loyalty/light/01-member.svg",
    discordName: "member",
    perks: [],
    support: "Standard",
    channel: "",
    earlyAccess: false,
    customRates: false,
  },
  {
    id: "client",
    name: "Client",
    minPence: 1,
    discountBps: 0,
    rewardMilli: 1250,
    monthlyBps: 0,
    color: "#7CC4FF",
    colorLight: "#2F8CFF",
    colorTextLight: "#1D6FB8",
    icon: "/loyalty/dark/02-client.svg",
    iconLight: "/loyalty/light/02-client.svg",
    discordName: "client",
    perks: ["1.25x daily rewards"],
    support: "Standard",
    channel: "Clients",
    earlyAccess: false,
    customRates: false,
  },
  {
    id: "insider",
    name: "Insider",
    minPence: 50_00,
    discountBps: 400,
    rewardMilli: 1500,
    monthlyBps: 0,
    color: "#B69CFF",
    colorLight: "#8B5CF6",
    colorTextLight: "#6A45D6",
    icon: "/loyalty/dark/03-insider.svg",
    iconLight: "/loyalty/light/03-insider.svg",
    discordName: "insider",
    perks: ["4% off every order", "1.5x daily rewards", "Priority support", "Early access to new services"],
    support: "Priority",
    channel: "Insiders",
    earlyAccess: true,
    customRates: false,
  },
  {
    id: "elite",
    name: "Elite",
    minPence: 250_00,
    discountBps: 600,
    rewardMilli: 2000,
    monthlyBps: 50,
    color: "#FFC94D",
    colorLight: "#D17F00",
    colorTextLight: "#A86F00",
    icon: "/loyalty/dark/04-elite.svg",
    iconLight: "/loyalty/light/04-elite.svg",
    discordName: "elite",
    perks: ["6% off every order", "2x daily rewards", "Priority support", "Early access to new services", "0.5% monthly bonus"],
    support: "Priority",
    channel: "Elite",
    earlyAccess: true,
    customRates: false,
  },
  {
    id: "icon",
    name: "Icon",
    minPence: 1000_00,
    discountBps: 800,
    rewardMilli: 3000,
    monthlyBps: 100,
    color: "#FF7A9C",
    colorLight: "#F23F6C",
    colorTextLight: "#C4204F",
    icon: "/loyalty/dark/05-icon.svg",
    iconLight: "/loyalty/light/05-icon.svg",
    discordName: "icon",
    perks: ["8% off every order", "3x daily rewards", "Fast lane support", "Early access to new services", "1% monthly bonus"],
    support: "Fast lane",
    channel: "Icon",
    earlyAccess: true,
    customRates: false,
  },
  {
    id: "legend",
    name: "Legend",
    minPence: 5000_00,
    discountBps: 1000,
    rewardMilli: 5000,
    monthlyBps: 200,
    color: "#C6FF3D",
    colorLight: "#4F9A00",
    colorTextLight: "#3F5A00",
    icon: "/loyalty/dark/06-legend.svg",
    iconLight: "/loyalty/light/06-legend.svg",
    discordName: "legend",
    perks: ["10% off every order", "5x daily rewards", "Personal support", "Early access to new services", "2% monthly bonus", "Custom rates on request"],
    support: "Personal",
    channel: "Legends",
    earlyAccess: true,
    customRates: true,
  },
];

export function levelFor(pence: number) {
  let current = LOYALTY_LEVELS[0];
  for (const level of LOYALTY_LEVELS) {
    if (pence >= level.minPence) current = level;
  }
  return current;
}

export function nextLevel(pence: number) {
  const current = levelFor(pence);
  return LOYALTY_LEVELS.find((level) => level.minPence > current.minPence) ?? null;
}

export const BOOSTER_DISCOUNT_BPS = 400;
export const BOOSTER_REWARD_MILLI = 1500;
export const HELPER_DISCOUNT_BPS = 600;
export const HELPER_REWARD_MILLI = 2000;

export const ROLE_MARKS = [
  { name: "Owner", match: "owner", color: "#F5B700", colorLight: "#C88500", colorTextLight: "#9A6A00", icon: "/roles/dark/owner.svg", iconLight: "/roles/light/owner.svg", rank: 100 },
  { name: "Admin", match: "admin", color: "#E4E4E7", colorLight: "#6B7A99", colorTextLight: "#52525B", icon: "/roles/dark/admin.svg", iconLight: "/roles/light/admin.svg", rank: 90 },
  { name: "Untrustworthy", match: "untrustworthy", color: "#E5484D", colorLight: "#E5484D", colorTextLight: "#C42B1C", icon: "/roles/dark/untrustworthy.svg", iconLight: "/roles/light/untrustworthy.svg", rank: 85 },
  { name: "Legend", match: "legend", color: "#C6FF3D", colorLight: "#4F9A00", colorTextLight: "#3F5A00", icon: "/loyalty/dark/06-legend.svg", iconLight: "/loyalty/light/06-legend.svg", rank: 70 },
  { name: "Icon", match: "icon", color: "#FF7A9C", colorLight: "#F23F6C", colorTextLight: "#C4204F", icon: "/loyalty/dark/05-icon.svg", iconLight: "/loyalty/light/05-icon.svg", rank: 60 },
  { name: "Elite", match: "elite", color: "#FFC94D", colorLight: "#D17F00", colorTextLight: "#A86F00", icon: "/loyalty/dark/04-elite.svg", iconLight: "/loyalty/light/04-elite.svg", rank: 50 },
  { name: "Reseller", match: "reseller", color: "#FF8A3D", colorLight: "#E8600A", colorTextLight: "#B8480F", icon: "/roles/dark/reseller.svg", iconLight: "/roles/light/reseller.svg", rank: 45 },
  { name: "Insider", match: "insider", color: "#B69CFF", colorLight: "#8B5CF6", colorTextLight: "#6A45D6", icon: "/loyalty/dark/03-insider.svg", iconLight: "/loyalty/light/03-insider.svg", rank: 40 },
  { name: "Helper", match: "helper", color: "#43D17A", colorLight: "#139A4C", colorTextLight: "#178046", icon: "/roles/dark/helper.svg", iconLight: "/roles/light/helper.svg", rank: 30 },
  { name: "Client", match: "client", color: "#7CC4FF", colorLight: "#2F8CFF", colorTextLight: "#1D6FB8", icon: "/loyalty/dark/02-client.svg", iconLight: "/loyalty/light/02-client.svg", rank: 20 },
  { name: "Server Booster", match: "server booster", color: "#F47FFF", colorLight: "#D43FE8", colorTextLight: "#A92BB8", icon: "/roles/dark/server-booster.svg", iconLight: "/roles/light/server-booster.svg", rank: 15 },
  { name: "Bot", match: "bot", color: "#4FD1C5", colorLight: "#0A9686", colorTextLight: "#0B7F75", icon: "/roles/dark/bot.svg", iconLight: "/roles/light/bot.svg", rank: 10 },
  { name: "Member", match: "member", color: "#A3A3A0", colorLight: "#8A8A85", colorTextLight: "#6F6F6A", icon: "/loyalty/dark/01-member.svg", iconLight: "/loyalty/light/01-member.svg", rank: 0 },
] as const;

export function accountRole(user: { role: string; loyaltyPence: number; discordRoles?: string; discordBoosting?: boolean }) {
  return headlineRole({
    siteRole: user.role,
    discordRoles: user.discordRoles,
    loyaltyName: levelFor(user.loyaltyPence).name,
    boosting: Boolean(user.discordBoosting),
  });
}

export function supportPriority(user: { role: string; loyaltyPence: number; discordRoles?: string; discordBoosting?: boolean }) {
  const mark = accountRole(user);
  if (mark.match === "untrustworthy") return -1;
  return mark.rank;
}

export function headlineRole(input: { siteRole?: string; discordRoles?: string; loyaltyName?: string; boosting?: boolean }) {
  const names = new Set((input.discordRoles ?? "").toLowerCase().split(",").map((part) => part.trim()).filter(Boolean));
  for (const part of String(input.siteRole ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)) {
    names.add(part);
  }
  if (input.boosting) names.add("server booster");
  if (input.loyaltyName) names.add(input.loyaltyName.toLowerCase());
  let best: (typeof ROLE_MARKS)[number] = ROLE_MARKS[ROLE_MARKS.length - 1];
  for (const mark of ROLE_MARKS) {
    if (names.has(mark.match) && mark.rank >= best.rank) best = mark;
  }
  return best;
}

export function hasDiscordRole(discordRoles: string, name: string) {
  return discordRoles.toLowerCase().split(",").map((part) => part.trim()).includes(name.toLowerCase());
}

export function staffBenefitTitle(role: string, discordRoles = "") {
  const names = new Set(discordRoles.toLowerCase().split(",").map((part) => part.trim()).filter(Boolean));
  for (const part of role.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean)) names.add(part);
  if (names.has("owner")) return "Owner" as const;
  if (names.has("admin")) return "Admin" as const;
  return null;
}

export function benefitLevel(pence: number, staff = false) {
  return staff ? LOYALTY_LEVELS[LOYALTY_LEVELS.length - 1] : levelFor(pence);
}

export function priceDiscountBps(manualBps: number, pence: number, staff = false, boost = false, helper = false) {
  const level = benefitLevel(pence, staff).discountBps;
  return Math.max(Math.min(Math.max(manualBps, 0), 10_000), level, boost ? BOOSTER_DISCOUNT_BPS : 0, helper ? HELPER_DISCOUNT_BPS : 0);
}

export function scaledReward(basePence: number, pence: number, staff = false, boost = false, helper = false) {
  if (basePence <= 0) return 0;
  const milli = Math.max(benefitLevel(pence, staff).rewardMilli, boost ? BOOSTER_REWARD_MILLI : 0, helper ? HELPER_REWARD_MILLI : 0);
  return Math.max(1, Math.round((basePence * milli) / 1000));
}

export function levelIndex(id: string) {
  return Math.max(0, LOYALTY_LEVELS.findIndex((level) => level.id === id));
}

export function articleFor(name: string) {
  return /^[aeiou]/i.test(name) ? "an" : "a";
}

export function benefitSummary(perks: string[]) {
  if (perks.length === 0) return "Your benefits start now.";
  const body = perks.map((perk, index) => (index === 0 ? perk : `${perk.charAt(0).toLowerCase()}${perk.slice(1)}`)).join(", ");
  return `${body}, starting now.`;
}

export type LoyaltyNext = {
  name: string;
  minPence: number;
  perks: string[];
  prompt: string;
};

export type LoyaltySnapshot = {
  id: string;
  name: string;
  color: string;
  colorLight: string;
  colorTextLight: string;
  icon: string;
  iconLight: string;
  pence: number;
  discountBps: number;
  appliedBps: number;
  discountLabel: string;
  perks: string[];
  next: LoyaltyNext | null;
  progress: number;
  barFrom: number;
  barTo: number;
  celebrate: { name: string; color: string; colorLight: string; colorTextLight: string; icon: string; iconLight: string; summary: string } | null;
  levels: { id: string; name: string; icon: string; iconLight: string; color: string; colorLight: string; colorTextLight: string; current: boolean }[];
  staff: boolean;
  boost: boolean;
  helper: boolean;
  badgeName: string;
  badgeColor: string;
  badgeColorLight: string;
  badgeColorTextLight: string;
  badgeIcon: string;
  badgeIconLight: string;
};

export function loyaltySnapshot(pence: number, seen: string, manualBps = 0, title: "Owner" | "Admin" | null = null, boost = false, discordRoles = "", helper = false): LoyaltySnapshot {
  const earned = levelFor(pence);
  const level = title ? benefitLevel(pence, true) : earned;
  const upcoming = title ? null : nextLevel(pence);
  const start = earned.minPence <= 1 ? 0 : earned.minPence;
  const end = upcoming ? upcoming.minPence : level.minPence;
  const span = Math.max(1, end - start);
  const appliedBps = priceDiscountBps(manualBps, pence, Boolean(title), boost, helper);
  const percent = appliedBps / 100;
  const percentLabel = Number.isInteger(percent) ? String(percent) : percent.toFixed(1);
  const roleMark = title ? ROLE_MARKS.find((mark) => mark.name === title) : undefined;
  const fromHelper = helper && appliedBps === HELPER_DISCOUNT_BPS && level.discountBps < appliedBps && manualBps < appliedBps;
  const fromBooster = !fromHelper && boost && appliedBps === BOOSTER_DISCOUNT_BPS && level.discountBps < appliedBps && manualBps < appliedBps;
  const fromLevel = !fromBooster && appliedBps > 0 && appliedBps === level.discountBps;
  const offPerk = upcoming?.perks.find((perk) => perk.includes("off every order"));
  return {
    id: title ? title.toLowerCase() : earned.id,
    name: title ?? earned.name,
    color: roleMark?.color ?? earned.color,
    colorLight: roleMark?.colorLight ?? earned.colorLight,
    colorTextLight: roleMark?.colorTextLight ?? earned.colorTextLight,
    icon: roleMark?.icon || earned.icon,
    iconLight: roleMark?.iconLight || earned.iconLight,
    pence,
    discountBps: level.discountBps,
    appliedBps,
    discountLabel: appliedBps > 0 ? (fromHelper ? `Helper discount, ${percentLabel}%` : fromBooster ? `Server Booster discount, ${percentLabel}%` : fromLevel ? `${level.name} discount, ${percentLabel}%` : `Your discount, ${percentLabel}%`) : "",
    perks: level.perks,
    next: upcoming
      ? {
          name: upcoming.name,
          minPence: upcoming.minPence,
          perks: upcoming.perks,
          prompt: offPerk ? `${offPerk} from your next one.` : upcoming.perks[0] ? `${upcoming.perks[0]}.` : "A higher level from your next top-up.",
        }
      : null,
    progress: title || !upcoming ? 1 : Math.min(1, Math.max(0, (pence - start) / span)),
    barFrom: title ? 0 : start,
    barTo: title ? level.minPence : end,
    celebrate: !title && earned.id !== "member" && levelIndex(earned.id) > levelIndex(seen) ? { name: earned.name, color: earned.color, colorLight: earned.colorLight, colorTextLight: earned.colorTextLight, icon: earned.icon, iconLight: earned.iconLight, summary: benefitSummary(earned.perks) } : null,
    levels: LOYALTY_LEVELS.map((item) => ({ id: item.id, name: item.name, icon: item.icon, iconLight: item.iconLight, color: item.color, colorLight: item.colorLight, colorTextLight: item.colorTextLight, current: item.id === level.id })),
    staff: Boolean(title),
    boost,
    helper,
    ...(() => {
      const badge = headlineRole({ siteRole: title?.toLowerCase(), discordRoles, loyaltyName: title ?? earned.name, boosting: boost });
      return { badgeName: badge.name, badgeColor: badge.color, badgeColorLight: badge.colorLight, badgeColorTextLight: badge.colorTextLight, badgeIcon: badge.icon, badgeIconLight: badge.iconLight };
    })(),
  };
}
