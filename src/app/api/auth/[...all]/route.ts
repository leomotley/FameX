import { cookies } from "next/headers";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { referralFromCookieHeader, rememberReferral } from "@/lib/referral";

const handler = toNextJsHandler(auth);
const callbacks = new Map<string, Promise<Response>>();

function run(request: Request, call: () => Promise<Response>) {
  return rememberReferral(referralFromCookieHeader(request.headers.get("cookie")), call);
}

/** Next only keeps Set-Cookie values written through cookies(). A combined header was dropping the OAuth state cookie. */
async function keepAuthCookies(response: Response) {
  const setCookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  if (!setCookies.length) return response;
  try {
    const jar = await cookies();
    for (const header of setCookies) {
      const [pair, ...attrs] = header.split(";").map((part) => part.trim());
      const eq = pair?.indexOf("=") ?? -1;
      if (!pair || eq <= 0) continue;
      const options: {
        path?: string;
        domain?: string;
        maxAge?: number;
        expires?: Date;
        httpOnly?: boolean;
        secure?: boolean;
        sameSite?: "lax" | "strict" | "none";
      } = {};
      for (const attr of attrs) {
        const [rawKey, ...rest] = attr.split("=");
        const key = rawKey.toLowerCase();
        const value = rest.join("=");
        if (key === "path") options.path = value;
        else if (key === "domain") options.domain = value;
        else if (key === "max-age" && Number.isFinite(Number(value))) options.maxAge = Number(value);
        else if (key === "expires") options.expires = new Date(value);
        else if (key === "httponly") options.httpOnly = true;
        else if (key === "secure") options.secure = true;
        else if (key === "samesite" && (value === "lax" || value === "strict" || value === "none")) options.sameSite = value;
      }
      jar.set(pair.slice(0, eq), pair.slice(eq + 1), options);
    }
  } catch {
    return response;
  }
  return response;
}

/** A second callback can lose the race after the account is already linked. Send that person to their account. */
async function recoverLinkedAccount(request: Request, response: Response) {
  const location = response.headers.get("location") ?? "";
  if (!location.includes("state_mismatch")) return response;
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=([^;]+)/);
  if (!match?.[1]) return response;
  const raw = decodeURIComponent(match[1]);
  const token = raw.split(".")[0] || raw;
  const session = await prisma.session.findFirst({
    where: { token: { in: [raw, token] }, expiresAt: { gt: new Date() } },
    select: { userId: true },
  });
  if (!session) return response;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { discordId: true, updatedAt: true },
  });
  if (!user?.discordId || Date.now() - user.updatedAt.getTime() > 2 * 60_000) return response;
  return Response.redirect(new URL("/account", process.env.BETTER_AUTH_URL || request.url), 302);
}

async function finish(request: Request, response: Response) {
  await keepAuthCookies(response);
  return recoverLinkedAccount(request, response);
}

export function GET(request: Request) {
  const url = new URL(request.url);
  const state = url.pathname.includes("/callback/") ? url.searchParams.get("state") : null;
  if (!state) return run(request, () => handler.GET(request)).then((response) => finish(request, response));
  const current = callbacks.get(state);
  if (current) return current.then((response) => response.clone());
  const pending = run(request, () => Promise.resolve(handler.GET(request)))
    .then((response) => finish(request, response))
    .finally(() => {
      setTimeout(() => callbacks.delete(state), 20_000);
    });
  callbacks.set(state, pending);
  return pending.then((response) => response.clone());
}

export function POST(request: Request) {
  return run(request, () => handler.POST(request)).then((response) => finish(request, response));
}
