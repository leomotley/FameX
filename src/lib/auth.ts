import { betterAuth } from "better-auth";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { verify as verifyArgon2 } from "argon2";
import { randomBytes } from "node:crypto";
import { randomAvatar } from "./avatars";
import { prisma } from "./db";
import { discordProfileFromToken } from "./discord-profile";
import { emailKey, placeholderName } from "./email-key";
import { getSettings } from "./settings";
import { noteSession } from "./session-log";

function referralCode() {
  return randomBytes(5).toString("hex");
}

async function verifyCredentialPassword(hash: string, password: string) {
  if (hash.startsWith("$argon2")) {
    try {
      return await verifyArgon2(hash, password);
    } catch {
      return false;
    }
  }
  return verifyPassword({ hash, password });
}

async function discordProfile(accessToken: string | null | undefined) {
  if (!accessToken || accessToken.startsWith("$ba$")) return null;
  try {
    return await discordProfileFromToken(accessToken);
  } catch {
    return null;
  }
}

/** User better-auth picked -> FameX user who already has this Discord id. */
const discordSignInOwner = new Map<string, string>();

async function signedInUserId(headerStore: Headers | undefined) {
  const cookie = headerStore?.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=([^;]+)/);
  if (!match?.[1]) return null;
  const raw = decodeURIComponent(match[1]);
  const token = raw.split(".")[0] ?? raw;
  const session = await prisma.session.findFirst({
    where: { token: { in: [raw, token] }, expiresAt: { gt: new Date() } },
    select: { userId: true },
  });
  return session?.userId ?? null;
}

async function adoptLinkedDiscord(account: { userId: string; accountId: string; providerId: string }, headerStore: Headers | undefined) {
  if (account.providerId !== "discord") return account;
  const owner = await prisma.user.findFirst({
    where: { discordId: account.accountId, NOT: { id: account.userId } },
    select: { id: true },
  });
  if (!owner) return account;
  const signedIn = await signedInUserId(headerStore);
  if (signedIn === account.userId) {
    throw new Error("This Discord account is already connected to another FameX account.");
  }
  discordSignInOwner.set(account.userId, owner.id);
  return { ...account, userId: owner.id };
}

async function syncDiscordLink(userId: string, discordId: string, accessToken?: string | null) {
  const taken = await prisma.user.findFirst({
    where: { discordId, NOT: { id: userId } },
    select: { id: true },
  });
  if (taken) {
    await prisma.account.deleteMany({ where: { userId, providerId: "discord" } });
    throw new Error("This Discord account is already connected to another FameX account.");
  }
  const profile = await discordProfile(accessToken);
  const name = profile?.name || "Discord";
  const avatarUrl = profile?.avatarUrl || "";
  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true, emailVerified: true },
  });
  const useDiscordName = Boolean(current && name !== "Discord" && placeholderName(current.name, current.email));
  const emailUpdate = await verifiedDiscordEmail(userId, current, profile?.email ?? "", Boolean(profile?.emailVerified));
  await prisma.user.update({
    where: { id: userId },
    data: {
      discordId,
      discordName: name,
      ...emailUpdate,
      ...(useDiscordName ? { name } : {}),
      ...(avatarUrl ? { discordAvatar: avatarUrl, image: avatarUrl } : {}),
    },
  });
  const { joinFamexServer } = await import("./discord-join");
  await joinFamexServer(discordId, accessToken).catch(() => undefined);
  const { syncDiscordRolesForUser } = await import("./discord-roles");
  await syncDiscordRolesForUser(userId).catch(() => undefined);
  const { ensureWelcome } = await import("./rewards");
  await ensureWelcome(userId).catch(() => undefined);
  try {
    const { cookies } = await import("next/headers");
    (await cookies()).delete("fx_discord_prompt");
  } catch {
    // Linking can run outside a request cookie store.
  }
}

async function verifiedDiscordEmail(
  userId: string,
  current: { email: string; emailVerified: boolean } | null,
  email: string,
  verified: boolean,
) {
  if (!current || !verified || !email.includes("@")) return {};
  const next = email.toLowerCase();
  if (current.email.toLowerCase() === next) return current.emailVerified ? {} : { emailVerified: true };
  if (current.emailVerified) return {};
  const key = emailKey(next);
  const clash = await prisma.user.findFirst({
    where: { NOT: { id: userId }, OR: [{ email: next }, { emailKey: key }] },
    select: { id: true },
  });
  if (clash) return {};
  return { email: next, emailVerified: true, emailKey: key };
}

const discordClientId = process.env.DISCORD_CLIENT_ID?.trim() || "";
const discordClientSecret = process.env.DISCORD_CLIENT_SECRET?.trim() || "";

export const auth = betterAuth({
  appName: "FameX",
  secret: process.env.AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
    password: {
      hash: async (password) => hashPassword(password),
      verify: async ({ hash, password }) => verifyCredentialPassword(hash, password),
    },
  },
  socialProviders: discordClientId && discordClientSecret
    ? {
        discord: {
          clientId: discordClientId,
          clientSecret: discordClientSecret,
          scope: ["identify", "email", "guilds.join"],
          mapProfileToUser: (profile) => {
            if (!profile.email) {
              throw new Error("Your Discord account needs a verified email to continue.");
            }
            return {
              email: profile.email.toLowerCase(),
              name: (profile.global_name || profile.username || "Discord").slice(0, 80),
              emailVerified: Boolean(profile.verified),
              image: profile.image_url,
            };
          },
        },
      }
    : {},
  account: {
    // The state is stored in the database. The extra signed cookie is dropped
    // on the Discord redirect in production, which was returning state_mismatch
    // and leaving the verification row unused.
    skipStateCookieCheck: true,
    accountLinking: {
      enabled: true,
      trustedProviders: ["discord"],
      allowDifferentEmails: true,
    },
  },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "customer", input: false },
      balancePence: { type: "number", defaultValue: 0, input: false },
      discountBps: { type: "number", defaultValue: 0, input: false },
      referralCode: { type: "string", required: true, defaultValue: referralCode, input: false },
      referredById: { type: "string", required: false, input: false },
      banned: { type: "boolean", defaultValue: false, input: false },
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const ownerId = discordSignInOwner.get(session.userId);
          if (ownerId) discordSignInOwner.delete(session.userId);
          const userId = ownerId ?? session.userId;
          if (ownerId && ownerId !== session.userId) {
            const shadow = await prisma.user.findUnique({
              where: { id: session.userId },
              select: { createdAt: true, balancePence: true, _count: { select: { orders: true, accounts: true } } },
            });
            const disposable =
              shadow &&
              Date.now() - shadow.createdAt.getTime() < 2 * 60_000 &&
              shadow.balancePence === 0 &&
              shadow._count.orders === 0 &&
              shadow._count.accounts === 0;
            if (disposable) await prisma.user.delete({ where: { id: session.userId } }).catch(() => undefined);
          }
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { banned: true, disabled: true },
          });
          if (!user || user.banned || user.disabled) {
            throw new Error("Account suspended");
          }
          return { data: { ...session, userId } };
        },
        after: async (session) => {
          try {
            if (session.id && session.userId) await noteSession(session.id, session.userId);
          } catch {
            return;
          }
        },
      },
    },
    user: {
      create: {
        before: async (user) => {
          const existing = await prisma.user.count();
          if (existing > 0) {
            const settings = await getSettings();
            if (settings.maintenance || !settings.registrationOpen) {
              throw new Error("Registration is closed");
            }
          }
          return {
            data: {
              ...user,
              email: user.email.toLowerCase(),
              referralCode: user.referralCode || referralCode(),
            },
          };
        },
        after: async (user) => {
          try {
            const key = emailKey(user.email);
            const data: { emailKey: string; image?: string } = { emailKey: key };
            if (!user.image) data.image = randomAvatar();
            await prisma.user.update({ where: { id: user.id }, data });
          } catch {
            // The account still exists. Referral is claimed below.
          }
          const { claimReferral } = await import("./referral");
          await claimReferral(user.id).catch(() => undefined);
        },
      },
    },
    account: {
      create: {
        before: async (account, context: { headers?: Headers } | null) => {
          return { data: await adoptLinkedDiscord(account, context?.headers) };
        },
        after: async (account) => {
          if (account.providerId !== "discord") return;
          try {
            await syncDiscordLink(account.userId, account.accountId, account.accessToken);
          } catch (error) {
            await prisma.account.deleteMany({ where: { id: account.id } }).catch(() => undefined);
            throw error;
          }
        },
      },
      update: {
        after: async (account) => {
          if (account.providerId !== "discord") return;
          try {
            await syncDiscordLink(account.userId, account.accountId, account.accessToken);
          } catch {
            return;
          }
        },
      },
    },
  },
  rateLimit: {
    window: 60,
    max: 20,
  },
  plugins: [twoFactor({ issuer: "FameX" }), nextCookies()],
});

export function discordOAuthEnabled() {
  return Boolean(discordClientId && discordClientSecret);
}
