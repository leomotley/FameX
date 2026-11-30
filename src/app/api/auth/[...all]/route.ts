import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { referralFromCookieHeader, rememberReferral } from "@/lib/referral";

const handler = toNextJsHandler(auth);
const callbacks = new Map<string, Promise<Response>>();

function run(request: Request, call: () => Promise<Response>) {
  return rememberReferral(referralFromCookieHeader(request.headers.get("cookie")), call);
}

export function GET(request: Request) {
  const url = new URL(request.url);
  const state = url.pathname.includes("/callback/") ? url.searchParams.get("state") : null;
  if (!state) return run(request, () => handler.GET(request));
  const current = callbacks.get(state);
  if (current) return current.then((response) => response.clone());
  const pending = run(request, () => Promise.resolve(handler.GET(request))).finally(() => {
    setTimeout(() => callbacks.delete(state), 20_000);
  });
  callbacks.set(state, pending);
  return pending.then((response) => response.clone());
}

export function POST(request: Request) {
  return run(request, () => handler.POST(request));
}
