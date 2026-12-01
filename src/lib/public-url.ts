const FALLBACK = "https://famex.media";

function envOrigin() {
  for (const key of ["BETTER_AUTH_URL", "APP_URL", "NEXT_PUBLIC_APP_URL"]) {
    const value = (process.env[key] || "").trim().replace(/\/$/, "");
    if (!value) continue;
    try {
      const url = new URL(value);
      if (isPublicHost(url.host)) return url.origin;
    } catch {
      continue;
    }
  }
  return "";
}

function isPublicHost(host: string) {
  const value = host.toLowerCase();
  if (!value) return false;
  if (value.includes("localhost") || value.startsWith("127.")) return true;
  if (/^[0-9a-f]{8,}:\d+$/i.test(value)) return false;
  if (!value.includes(".")) return false;
  return true;
}

export function publicOrigin(request: Request) {
  const fromEnv = envOrigin();
  if (fromEnv) return fromEnv;

  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ?? "";
  const host = request.headers.get("host")?.split(",")[0]?.trim() ?? "";
  const protoHeader = (request.headers.get("x-forwarded-proto") ?? "").split(",")[0]?.trim();
  const candidate = [forwarded, host].find((item) => isPublicHost(item));
  if (candidate) {
    const local = candidate.includes("localhost") || candidate.startsWith("127.");
    const proto = protoHeader || (local ? "http" : "https");
    return `${proto}://${candidate}`;
  }

  try {
    const fromUrl = new URL(request.url);
    if (isPublicHost(fromUrl.host)) return fromUrl.origin;
  } catch {
    // ignore
  }

  return FALLBACK;
}

export function mcpResourceUrl(request: Request) {
  return `${publicOrigin(request)}/api/mcp`;
}
