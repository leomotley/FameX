import { authorizationServerMetadata, oauthCorsHeaders } from "@/lib/oauth-metadata";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: oauthCorsHeaders() });
}

export function GET(request: Request) {
  return Response.json(authorizationServerMetadata(request), { headers: oauthCorsHeaders() });
}
