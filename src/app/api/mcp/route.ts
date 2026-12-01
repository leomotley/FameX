import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userFromRequest } from "@/lib/api-key";
import { createFamexMcp } from "@/lib/mcp-server";
import { oauthCorsHeaders } from "@/lib/oauth-metadata";
import { publicOrigin } from "@/lib/public-url";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: oauthCorsHeaders() });
}

async function handle(request: Request) {
  const ip = clientIp(request.headers);
  if (!rateLimit(`mcp:${ip}`, 60, 60_000).ok) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: oauthCorsHeaders() });
  }
  const origin = publicOrigin(request);
  const user = await userFromRequest(request);
  if (!user) {
    return Response.json(
      { error: "Sign in required" },
      {
        status: 401,
        headers: {
          ...oauthCorsHeaders(),
          "WWW-Authenticate": `Bearer realm="FameX", resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
        },
      },
    );
  }
  const server = createFamexMcp(user, origin);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  const response = await transport.handleRequest(request);
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(oauthCorsHeaders())) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export { handle as GET, handle as POST, handle as DELETE };
