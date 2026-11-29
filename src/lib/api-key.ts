import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { userFromOauthToken } from "./oauth";

export async function userFromApiKey(key: string) {
  if (!key || key.length < 16 || key.length > 200) return null;
  const hash = createHash("sha256").update(key).digest("hex");
  const row = await prisma.apiKey.findUnique({ where: { hash }, include: { user: true } });
  if (!row || row.user.banned || row.user.disabled) return null;
  const left = Buffer.from(hash);
  const right = Buffer.from(row.hash);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  await prisma.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return row.user;
}

export function keyFromRequest(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return request.headers.get("x-api-key")?.trim() ?? "";
}

export async function userFromRequest(request: Request) {
  const key = keyFromRequest(request);
  return (await userFromApiKey(key)) ?? (await userFromOauthToken(key));
}
