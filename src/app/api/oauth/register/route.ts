import { prisma } from "@/lib/db";
import { newToken } from "@/lib/oauth";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!rateLimit(`oauth-register:${clientIp(request.headers)}`, 20, 60_000).ok) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { client_name?: string; redirect_uris?: string[] } | null;
  const uris = body?.redirect_uris?.filter((uri) => /^https?:\/\//.test(uri)).slice(0, 8) ?? [];
  if (uris.length === 0) return Response.json({ error: "redirect_uris required" }, { status: 400 });
  const clientId = newToken();
  await prisma.oauthClient.create({
    data: { clientId, name: (body?.client_name || "App").slice(0, 80), redirectUris: JSON.stringify(uris) },
  });
  return Response.json({ client_id: clientId, client_name: body?.client_name || "App", redirect_uris: uris, token_endpoint_auth_method: "none" });
}
