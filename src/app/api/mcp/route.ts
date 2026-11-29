import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userFromRequest } from "@/lib/api-key";
import { createFamexMcp } from "@/lib/mcp-server";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const ip = clientIp(request.headers);
  if (!rateLimit(`mcp:${ip}`, 60, 60_000).ok) return Response.json({ error: "Too many requests" }, { status: 429 });
  const origin = new URL(request.url).origin;
  const user = await userFromRequest(request);
  if (!user) {
    return Response.json(
      { error: "Sign in required" },
      { status: 401, headers: { "WWW-Authenticate": `Bearer realm="FameX", resource_metadata="${origin}/.well-known/oauth-protected-resource"` } },
    );
  }
  const server = createFamexMcp(user, origin);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}

export { handle as GET, handle as POST, handle as DELETE };
