const API_URL = "https://worldofsmm.com/api/v2";

export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderError";
  }
}

function redact(text: string) {
  const key = process.env.API_KEY_SMM;
  if (!key || !text.includes(key)) return text;
  return text.split(key).join("[redacted]");
}

export async function smm(params: Record<string, string>) {
  const key = process.env.API_KEY_SMM;
  if (!key) throw new ProviderError("Provider is not configured.");

  const body = new URLSearchParams({ key, ...params });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: controller.signal,
    });
    const text = redact(await response.text());
    let data: unknown;
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      throw new ProviderError("The provider returned an unexpected response.");
    }
    if (data && typeof data === "object" && !Array.isArray(data) && "error" in data) {
      const error = (data as { error?: unknown }).error;
      const message = typeof error === "string" ? redact(error).slice(0, 240) : "The provider rejected the request.";
      throw new ProviderError(message);
    }
    return data;
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError("The provider didn't respond.");
  } finally {
    clearTimeout(timer);
  }
}

export function providerDropped(error: string) {
  const lower = error.toLowerCase();
  return (
    lower.includes("service is disabled") ||
    lower.includes("incorrect service") ||
    lower.includes("service not found") ||
    lower.includes("inactive service") ||
    lower.includes("service unavailable") ||
    lower.includes("service has been removed")
  );
}

export function providerFunds(error: string) {
  const lower = error.toLowerCase();
  return lower.includes("not enough funds") || lower.includes("insufficient funds") || lower.includes("not enough balance");
}

export function publicProviderMessage(error: string) {
  const lower = error.toLowerCase();
  if (providerDropped(lower)) return "unavailable";
  if (lower.includes("not enough funds") || lower.includes("api key") || lower.includes("incorrect api")) {
    return "provider";
  }
  if (lower.includes("invalid link") || lower.includes("link")) return "link";
  if (lower.includes("min") || lower.includes("max") || lower.includes("quantity")) return "quantity";
  return "generic";
}
