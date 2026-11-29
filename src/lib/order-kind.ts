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

export function quantityPresets(min: number, max: number) {
  const values = [min, Math.min(max, Math.max(min, min * 10)), Math.min(max, Math.max(min, min * 50))];
  return [...new Set(values.filter((value) => value >= min && value <= max && value > 0))];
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
