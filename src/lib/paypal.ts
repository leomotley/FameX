import { createHash } from "node:crypto";

type PaypalMethod = { clientId: string; clientSecret: string; sandbox: boolean };

type PaypalError = { error_description?: string; message?: string; details?: { description?: string; issue?: string }[] };

function base(sandbox: boolean) {
  return sandbox ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
}

function paypalMessage(status: number, data: PaypalError | null) {
  const detail = data?.details?.[0];
  const text = (detail?.description || data?.error_description || data?.message || detail?.issue || "").replace(/\s+/g, " ").slice(0, 180);
  if (status === 401 || /invalid_client|authentication failed/i.test(text)) {
    return "PayPal refused the client ID or secret. Sandbox keys need Sandbox left on. Live keys need it off.";
  }
  if (/CURRENCY/i.test(text)) return "PayPal cannot charge GBP with this app. Use an account that accepts GBP, or change the currency in PayPal.";
  return text || "PayPal did not start the payment.";
}

async function requestToken(method: PaypalMethod, sandbox: boolean) {
  const auth = Buffer.from(`${method.clientId}:${method.clientSecret}`).toString("base64");
  try {
    const response = await fetch(`${base(sandbox)}/v1/oauth2/token`, {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(2500),
    });
    const data = (await response.json().catch(() => null)) as ({ access_token?: string } & PaypalError) | null;
    if (!response.ok || !data?.access_token) return { status: response.status, error: paypalMessage(response.status, data) };
    return { access: data.access_token, sandbox };
  } catch {
    return { status: 0, error: "PayPal did not respond." };
  }
}

const refused = "PayPal refused this client ID and secret on both sandbox and live. In PayPal, open Apps and Credentials, reveal or generate the secret, and paste that pair again.";

type TokenResult = { access: string; sandbox: boolean } | { error: string };

const tokenCache = new Map<string, { until: number; result: TokenResult }>();
const tokenJobs = new Map<string, Promise<TokenResult>>();

function credentialKey(method: PaypalMethod) {
  return createHash("sha256").update(`${method.sandbox}\n${method.clientId}\n${method.clientSecret}`).digest("hex");
}

async function token(method: PaypalMethod): Promise<TokenResult> {
  const key = credentialKey(method);
  const hit = tokenCache.get(key);
  if (hit && hit.until > Date.now()) return hit.result;
  const running = tokenJobs.get(key);
  if (running) return running;
  const job = (async (): Promise<TokenResult> => {
    const first = await requestToken(method, method.sandbox);
    if ("access" in first) return first;
    if (first.status !== 401) return { error: first.error };
    const second = await requestToken(method, !method.sandbox);
    if ("access" in second) return second;
    return { error: refused };
  })().then((result) => {
    tokenCache.set(key, { until: Date.now() + ("error" in result ? 60_000 : 8 * 60_000), result });
    tokenJobs.delete(key);
    return result;
  });
  tokenJobs.set(key, job);
  return job;
}

export async function testPaypalCredentials(method: PaypalMethod) {
  const result = await token(method);
  if ("error" in result) return result;
  return { ok: true as const, sandbox: result.sandbox };
}

export async function createPaypalCheckout(method: PaypalMethod, value: string, returnUrl: string, cancelUrl: string, topUpId: string) {
  const access = await token(method);
  if ("error" in access) return access;
  const response = await fetch(`${base(access.sandbox)}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${access.access}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": topUpId,
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{ custom_id: topUpId, amount: { currency_code: "GBP", value } }],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "FameX",
            locale: "en-GB",
            shipping_preference: "NO_SHIPPING",
            user_action: "PAY_NOW",
            return_url: returnUrl,
            cancel_url: cancelUrl,
          },
        },
      },
    }),
  });
  const data = (await response.json().catch(() => null)) as ({ id?: string; links?: { rel: string; href: string }[] } & PaypalError) | null;
  const approve = data?.links?.find((link) => link.rel === "payer-action" || link.rel === "approve")?.href;
  if (!response.ok || !data?.id || !approve) return { error: paypalMessage(response.status, data) };
  return { id: data.id, approve, sandbox: access.sandbox };
}

export async function paypalCheckoutState(method: PaypalMethod, orderId: string) {
  const access = await token(method);
  if ("error" in access) return "unknown" as const;
  let response: Response;
  try {
    response = await fetch(`${base(access.sandbox)}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Bearer ${access.access}` },
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    return "unknown" as const;
  }
  if (response.status === 404) return "missing" as const;
  if (!response.ok) return "unknown" as const;
  const data = (await response.json().catch(() => null)) as { status?: string } | null;
  const status = String(data?.status ?? "").toUpperCase();
  if (status === "COMPLETED") return "completed" as const;
  if (status === "APPROVED") return "approved" as const;
  if (status === "VOIDED") return "voided" as const;
  return "open" as const;
}

export async function capturePaypalCheckout(method: PaypalMethod, orderId: string) {
  const access = await token(method);
  if ("error" in access) return false;
  const response = await fetch(`${base(access.sandbox)}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access.access}`, "Content-Type": "application/json" },
  });
  const data = (await response.json().catch(() => null)) as { status?: string } | null;
  return response.ok && data?.status === "COMPLETED";
}
