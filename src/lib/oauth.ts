import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";

export function hashToken(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function pkce(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

export async function userFromOauthToken(token: string) {
  if (!token || token.startsWith("fx_") || token.length < 20) return null;
  const row = await prisma.oauthToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.expiresAt.getTime() < Date.now()) return null;
  const user = await prisma.user.findUnique({ where: { id: row.userId } });
  if (!user || user.banned || user.disabled) return null;
  return user;
}

export function newToken() {
  return randomBytes(32).toString("base64url");
}
