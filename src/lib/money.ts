export type PriceSettings = {
  usdToGbpMicros: number;
  markupBps: number;
};

export function listRatePence(
  service: { providerRateUsdMicros: number; rateOverridePence: number | null },
  settings: PriceSettings,
  discountBps: number,
) {
  let perThousand = service.rateOverridePence;
  if (perThousand == null) {
    const microGbp = Math.round((service.providerRateUsdMicros * settings.usdToGbpMicros) / 1_000_000);
    const marked = Math.round((microGbp * (10_000 + settings.markupBps)) / 10_000);
    perThousand = Math.round(marked / 10_000);
  }
  const safeDiscount = Math.min(Math.max(discountBps, 0), 10_000);
  return Math.max(0, Math.round((perThousand * (10_000 - safeDiscount)) / 10_000));
}

export function depositFeePence(amountPence: number, fixedPence: number, variableBps: number) {
  const fixed = Math.max(0, fixedPence);
  const percent = Math.min(Math.max(variableBps, 0), 10_000);
  return fixed + Math.round((amountPence * percent) / 10_000);
}

export function chargeForQuantity(quantity: number, perThousandPence: number) {
  if (!Number.isFinite(quantity) || !Number.isFinite(perThousandPence)) return 0;
  if (quantity <= 0 || perThousandPence <= 0) return 0;
  return Math.round((quantity * perThousandPence) / 1000);
}

export function estimateProviderCents(quantity: number, rateUsdMicros: number) {
  const microUsd = Math.round((quantity * rateUsdMicros) / 1000);
  return Math.round(microUsd / 10_000);
}

export function usdCentsToGbpPence(cents: number, fxMicros: number) {
  return Math.round((cents * fxMicros) / 1_000_000);
}

export function penceToRateString(pence: number) {
  return (pence / 100).toFixed(4).replace(/0+$/, "").replace(/\.$/, "") || "0";
}

export function usdStringToCents(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}
