export function safeInt(value: unknown, fallback = 0) {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(number) ? number : fallback;
}

export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

export function parseDigitsInt(value: string) {
  const digits = digitsOnly(value);
  if (!digits) return null;
  const number = Number(digits);
  return Number.isSafeInteger(number) ? number : null;
}

export function canTypeInt(raw: string, minimum: number, maximum: number) {
  if (raw === "") return true;
  if (!/^\d+$/.test(raw)) return false;
  const prefix = Number(raw);
  if (!Number.isSafeInteger(prefix) || prefix > maximum) return false;
  if (prefix >= minimum) return true;
  let scale = 10;
  while (prefix * scale <= maximum && scale < 1e15) {
    const low = prefix * scale;
    if (low + scale - 1 >= minimum) return true;
    scale *= 10;
  }
  return false;
}

export function clampInt(raw: string, minimum: number, maximum: number) {
  const typed = parseDigitsInt(raw);
  if (typed == null || typed < minimum) return minimum;
  return Math.min(typed, maximum);
}

function groupFromFiveDigits(value: number) {
  const text = String(Math.trunc(Math.abs(safeInt(value))));
  if (text.length < 5) return text;
  return text.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function groupThousands(value: number) {
  return String(Math.trunc(Math.abs(safeInt(value)))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function plainLabel(value: string) {
  return value
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/[★☆]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function formatCount(value: number) {
  const amount = safeInt(value);
  const negative = amount < 0;
  return `${negative ? "−" : ""}${groupFromFiveDigits(amount)}`;
}

export function formatPence(pence: number) {
  const amount = safeInt(pence);
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const pounds = Math.trunc(abs / 100);
  const remainder = abs % 100;
  const grouped = groupThousands(pounds);
  const body = remainder === 0 ? grouped : `${grouped}.${String(remainder).padStart(2, "0")}`;
  return `${negative ? "−" : ""}£${body}`;
}

export function formatRatePence(pence: number) {
  const amount = safeInt(pence);
  const pounds = amount / 100;
  const fixed = pounds.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return `£${fixed}`;
}

export function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatShortDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatCompactDate(date: Date) {
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

export function formatShortDateTime(date: Date) {
  return `${formatShortDate(date)}, ${formatTime(date)}`;
}

export function formatLastSeen(date: Date | null | undefined) {
  if (!date) return "Never";
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return "Just now";
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))}m ago`;
  if (seconds < 86400) return `${Math.max(1, Math.round(seconds / 3600))}h ago`;
  if (seconds < 86400 * 7) return `${Math.max(1, Math.round(seconds / 86400))}d ago`;
  return formatShortDate(date);
}

export function formatTime(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .replace(/\s?am/i, " a.m.")
    .replace(/\s?pm/i, " p.m.")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatDateTime(date: Date) {
  return `${formatDate(date)}, ${formatTime(date)}`;
}

export function parsePoundsToPence(input: string) {
  const trimmed = input.trim().replace(/£/g, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [pounds, fraction = ""] = trimmed.split(".");
  const pence = Number(pounds) * 100 + Number((fraction + "00").slice(0, 2));
  if (!Number.isSafeInteger(pence)) return null;
  return pence;
}

export function parseFxMicros(input: string) {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!(value > 0 && value < 100)) return null;
  return Math.round(value * 1_000_000);
}

export function formatFx(micros: number) {
  return (micros / 1_000_000).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

export function bpsToPercent(bps: number) {
  return bps / 100;
}

export function formatDuration(ms: number) {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 48) return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
  const days = Math.floor(hours / 24);
  const hourRest = hours % 24;
  return hourRest === 0 ? `${days}d` : `${days}d ${hourRest}h`;
}

export function parsePercentToBps(input: string, maxPercent: number) {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (value < 0 || value > maxPercent) return null;
  return Math.round(value * 100);
}
