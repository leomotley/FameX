import type { Prisma } from "@prisma/client";

export type CustomerFilters = {
  email: string;
  twoFactor: string;
  discord: string;
  balance: string;
  access: string;
};

export const customerFilterDefaults: CustomerFilters = {
  email: "any",
  twoFactor: "any",
  discord: "any",
  balance: "any",
  access: "any",
};

export function parseCustomerFilter(raw: string): CustomerFilters {
  const parts = Object.fromEntries(
    raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [key, value] = part.split(":");
        return [key, value];
      }),
  );
  return {
    email: parts.email || "any",
    twoFactor: parts.twoFactor || "any",
    discord: parts.discord || "any",
    balance: parts.balance || "any",
    access: parts.access || "any",
  };
}

export function encodeCustomerFilters(filters: CustomerFilters) {
  return Object.entries(filters)
    .filter(([, value]) => value !== "any")
    .map(([key, value]) => `${key}:${value}`)
    .join(",");
}

export function customerFilterWhere(filter: string): Prisma.UserWhereInput {
  const parsed = parseCustomerFilter(filter);
  return {
    ...(parsed.email === "verified" ? { emailVerified: true } : {}),
    ...(parsed.email === "unverified" ? { emailVerified: false } : {}),
    ...(parsed.twoFactor === "on" ? { twoFactorEnabled: true } : {}),
    ...(parsed.twoFactor === "off" ? { twoFactorEnabled: false } : {}),
    ...(parsed.discord === "connected" ? { discordId: { not: null } } : {}),
    ...(parsed.discord === "none" ? { OR: [{ discordId: null }, { discordId: "" }] } : {}),
    ...(parsed.balance === "has" ? { balancePence: { gt: 0 } } : {}),
    ...(parsed.balance === "empty" ? { balancePence: { lte: 0 } } : {}),
    ...(parsed.access === "active" ? { banned: false, disabled: false } : {}),
    ...(parsed.access === "suspended" ? { OR: [{ banned: true }, { disabled: true }] } : {}),
  };
}
