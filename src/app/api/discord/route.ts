import { discordConfig, handleDiscordInteraction, verifyDiscordRequest } from "@/lib/discord";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.text();
  const config = await discordConfig();
  if (!config.publicKey) return new Response("Discord is not connected.", { status: 503 });
  const valid = verifyDiscordRequest(body, request.headers.get("x-signature-ed25519"), request.headers.get("x-signature-timestamp"), config.publicKey);
  if (!valid) return new Response("Bad signature.", { status: 401 });
  let interaction: Parameters<typeof handleDiscordInteraction>[0];
  try {
    interaction = JSON.parse(body);
  } catch {
    return new Response("Bad request.", { status: 400 });
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const proto = request.headers.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const origin = /^[a-z0-9.-]+(?::\d+)?$/i.test(host) ? `${proto}://${host}` : "";
  const result = await handleDiscordInteraction(interaction, origin);
  return Response.json(result);
}
