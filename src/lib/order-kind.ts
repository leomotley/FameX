export type OrderKind =
  | "default"
  | "package"
  | "comments"
  | "mentions"
  | "subscription"
  | "comment_likes"
  | "poll"
  | "invites";

export const DELAY_MINUTES = [0, 5, 10, 15, 20, 30, 40, 50, 60, 90, 120, 150, 180, 210, 240, 270, 300, 360, 420, 480, 540, 600];

export function orderKind(type: string): OrderKind {
  const value = type.toLowerCase();
  if (value.includes("package")) return "package";
  if (value.includes("comment like")) return "comment_likes";
  if (value.includes("subscription")) return "subscription";
  if (value.includes("mention")) return "mentions";
  if (value.includes("poll")) return "poll";
  if (value.includes("invite")) return "invites";
  if (value.includes("comment")) return "comments";
  return "default";
}

const QUANTITY_STEPS = [100, 250, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000];

function niceQuantity(target: number, min: number, max: number) {
  const capped = Math.min(max, Math.max(min, target));
  let best = min;
  for (const step of QUANTITY_STEPS) {
    if (step < min || step > max) continue;
    if (step <= capped) best = step;
  }
  return best;
}

export function quantityPresets(min: number, max: number, ratePence = 0) {
  const floor = Math.max(1, min);
  const ceiling = Math.max(floor, max);
  const basic = [floor, Math.min(ceiling, Math.max(floor, floor * 10)), Math.min(ceiling, Math.max(floor, floor * 50))];
  const usual = [...new Set(basic.filter((value) => value >= floor && value <= ceiling))];
  const largestCharge = ratePence > 0 ? Math.round((usual[usual.length - 1] * ratePence) / 1000) : 100;
  if (ratePence <= 0 || largestCharge >= 100) return usual;
  const priced = [100, 500, 1_000].map((pence) => niceQuantity(Math.round((pence * 1000) / ratePence), floor, ceiling));
  const choices = [...new Set(priced)];
  if (choices.length >= 3) return choices;
  for (const step of QUANTITY_STEPS) {
    if (choices.length >= 3) break;
    if (step >= floor && step <= ceiling && !choices.includes(step)) choices.push(step);
  }
  return choices.sort((left, right) => left - right).slice(0, 3);
}

export function linesOf(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function isHttpLink(value: string) {
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > 2048) return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isExpiry(value: string) {
  if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(value)) return false;
  const [day, month, year] = value.split("/").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
