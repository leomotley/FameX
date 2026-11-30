import { betterAuth } from "better-auth";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { verify as verifyArgon2 } from "argon2";
import { randomBytes } from "node:crypto";
import { prisma } from "./db";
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
          return {
            data: {
              ...user,
              email: user.email.toLowerCase(),
              referralCode: user.referralCode || referralCode(),
            },
          };
        },
      },
    },
  },
  rateLimit: {
    window: 60,
    max: 30,
  },
  plugins: [twoFactor({ issuer: "FameX" }), nextCookies()],
});
