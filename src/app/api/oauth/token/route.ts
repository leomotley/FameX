import { prisma } from "@/lib/db";
import { hashToken, newToken, pkce } from "@/lib/oauth";
import { oauthCorsHeaders } from "@/lib/oauth-metadata";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: oauthCorsHeaders() });
}

export async function POST(request: Request) {
  if (!rateLimit(`oauth-token:${clientIp(request.headers)}`, 30, 60_000).ok) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: oauthCorsHeaders() });
  }
  const body = await request.formData().catch(() => request.json().catch(() => null));
  const read = (key: string) => {
    if (body instanceof FormData) return String(body.get(key) ?? "");
    if (body && typeof body === "object" && key in body) return String((body as Record<string, unknown>)[key] ?? "");
    return "";
  };
  const grant = read("grant_type");
  const clientId = read("client_id");
  const client = await prisma.oauthClient.findUnique({ where: { clientId } });
  if (!client) return Response.json({ error: "invalid_client" }, { status: 400, headers: oauthCorsHeaders() });

  if (grant === "refresh_token") {
    const current = await prisma.oauthToken.findUnique({ where: { tokenHash: hashToken(read("refresh_token")) } });
    if (!current || current.clientId !== clientId || current.expiresAt.getTime() < Date.now()) {
      return Response.json({ error: "invalid_grant" }, { status: 400, headers: oauthCorsHeaders() });
    }
    const access = newToken();
    const refresh = newToken();
    const expires = new Date(Date.now() + 1000 * 60 * 60);
    await prisma.oauthToken.delete({ where: { id: current.id } });
    await prisma.oauthToken.create({ data: { tokenHash: hashToken(access), userId: current.userId, clientId, expiresAt: expires } });
    await prisma.oauthToken.create({ data: { tokenHash: hashToken(refresh), userId: current.userId, clientId, expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30) } });
    return Response.json(
      { access_token: access, refresh_token: refresh, token_type: "Bearer", expires_in: 3600, scope: "famex" },
      { headers: oauthCorsHeaders() },
    );
  }

  if (grant !== "authorization_code") {
    return Response.json({ error: "unsupported_grant_type" }, { status: 400, headers: oauthCorsHeaders() });
  }
  const code = await prisma.oauthGrant.findUnique({ where: { codeHash: hashToken(read("code")) } });
  const redirect = read("redirect_uri");
  const verifier = read("code_verifier");
  if (!code || code.used || code.clientId !== clientId || code.redirectUri !== redirect || code.expiresAt.getTime() < Date.now()) {
    return Response.json({ error: "invalid_grant" }, { status: 400, headers: oauthCorsHeaders() });
  }
  if (!verifier || pkce(verifier) !== code.challenge) {
    return Response.json({ error: "invalid_grant" }, { status: 400, headers: oauthCorsHeaders() });
  }
  await prisma.oauthGrant.update({ where: { id: code.id }, data: { used: true } });
  const access = newToken();
  const refresh = newToken();
  await prisma.oauthToken.create({ data: { tokenHash: hashToken(access), userId: code.userId, clientId, expiresAt: new Date(Date.now() + 1000 * 60 * 60) } });
  await prisma.oauthToken.create({ data: { tokenHash: hashToken(refresh), userId: code.userId, clientId, expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30) } });
  return Response.json(
    { access_token: access, refresh_token: refresh, token_type: "Bearer", expires_in: 3600, scope: "famex" },
    { headers: oauthCorsHeaders() },
  );
}
