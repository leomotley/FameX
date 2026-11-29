import { userFromApiKey } from "@/lib/api-key";
import { runCustomerAction } from "@/lib/customer-api";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

async function readParams(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const data = (await request.json()) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value == null ? "" : String(value)]));
  }
  const form = await request.formData();
  return Object.fromEntries([...form.entries()].map(([key, value]) => [key, String(value)]));
}

export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  if (!rateLimit(`api:${ip}`, 60, 60_000).ok) return json({ error: "Too many requests" }, 429);

  let params: Record<string, string>;
  try {
    params = await readParams(request);
  } catch {
    return json({ error: "Invalid request" });
  }

  const user = await userFromApiKey(params.key ?? "");
  if (!user) return json({ error: "Incorrect API key" });
  if (!rateLimit(`api-user:${user.id}`, 120, 60_000).ok) return json({ error: "Too many requests" }, 429);

  const origin = new URL(request.url).origin;
  return json(await runCustomerAction(user, params, origin));
}
