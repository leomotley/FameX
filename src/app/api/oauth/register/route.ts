import { prisma } from "@/lib/db";
import { newToken } from "@/lib/oauth";
import { oauthCorsHeaders } from "@/lib/oauth-metadata";
import { clientIp, rateLimit } from "@/lib/rate-limit";

function allowedRedirect(uri: string) {
  try {
    const url = new URL(uri);
    if (url.protocol === "https:") return true;
    if (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) return true;
    if (url.protocol === "claude:" || url.protocol === "cursor:") return true;
    return false;
  } catch {
    return false;
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: oauthCorsHeaders() });
}

export async function POST(request: Request) {
  if (!rateLimit(`oauth-register:${clientIp(request.headers)}`, 20, 60_000).ok) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: oauthCorsHeaders() });
  }
  const body = (await request.json().catch(() => null)) as {
    client_name?: string;
    redirect_uris?: string[];
    token_endpoint_auth_method?: string;
  } | null;
  const uris = body?.redirect_uris?.filter((uri) => typeof uri === "string" && allowedRedirect(uri)).slice(0, 8) ?? [];
  if (uris.length === 0) {
    return Response.json({ error: "invalid_redirect_uri", error_description: "redirect_uris required" }, { status: 400, headers: oauthCorsHeaders() });
  }
  const clientId = newToken();
  const name = (body?.client_name || "App").slice(0, 80);
  await prisma.oauthClient.create({
    data: { clientId, name, redirectUris: JSON.stringify(uris) },
  });
  return Response.json(
    {
      client_id: clientId,
      client_name: name,
      redirect_uris: uris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      code_challenge_methods_supported: ["S256"],
    },
    { status: 201, headers: oauthCorsHeaders() },
  );
}
