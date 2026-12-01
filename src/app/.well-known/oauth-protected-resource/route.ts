import { oauthCorsHeaders, protectedResourceMetadata } from "@/lib/oauth-metadata";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: oauthCorsHeaders() });
}

export function GET(request: Request) {
  return Response.json(protectedResourceMetadata(request), { headers: oauthCorsHeaders() });
}
