import { headers } from "next/headers";
import { prisma } from "./db";
import { clientIp } from "./rate-limit";
const notedDays = new Set<string>();
const STALE_MS = 5 * 60_000;

function londonDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(date);
}

export function deviceFromAgent(agent: string) {
  const browser = /Edg\//.test(agent) ? "Edge" : /Chrome\//.test(agent) ? "Chrome" : /Firefox\//.test(agent) ? "Firefox" : /Safari\//.test(agent) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(agent) ? "iPhone" : /Android/.test(agent) ? "Android" : /Mac OS/.test(agent) ? "Mac" : /Windows/.test(agent) ? "Windows" : /Linux/.test(agent) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

export async function placeFromIp(ip: string) {
  if (!ip || ip === "unknown" || /^(127\.|10\.|192\.168\.|::1|0\.0\.0\.0|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) {
    return { label: ip ? "This network" : "", city: "", country: "" };
  }
  try {
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(2000) });
    const data = (await response.json()) as { success?: boolean; city?: string; country?: string };
    if (!data.success) return { label: "", city: "", country: "" };
    const city = data.city?.trim() || "";
    const country = data.country?.trim() || "";
    return { label: [city, country].filter(Boolean).join(", "), city, country };
  } catch {
    return { label: "", city: "", country: "" };
  }
}

async function locate(ip: string) {
  return (await placeFromIp(ip)).label || (ip ? "This network" : "");
}

export async function touchPresence(user: { id: string; lastSeenAt?: Date | null }) {
  const now = Date.now();
  const day = londonDay();
  const dayKey = `${user.id}:${day}`;
  const jobs: Promise<unknown>[] = [];
  if (!user.lastSeenAt || now - user.lastSeenAt.getTime() > STALE_MS) {
    jobs.push(prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date(now) } }));
  }
  if (!notedDays.has(dayKey)) {
    notedDays.add(dayKey);
    jobs.push(
      prisma.loginDay.upsert({
        where: { userId_day: { userId: user.id, day } },
        create: { userId: user.id, day },
        update: {},
      }),
    );
  }
  if (jobs.length === 0) return;
  await Promise.all(jobs).catch(() => undefined);
}

export async function noteSession(sessionId: string, userId: string) {
  let ip = "";
  let agent = "";
  try {
    const headerStore = await headers();
    ip = clientIp(headerStore);
    agent = headerStore.get("user-agent") ?? "";
  } catch {
    return;
  }
  try {
    await prisma.session.update({
      where: { id: sessionId },
      data: { ipAddress: ip.slice(0, 64), userAgent: agent.slice(0, 300), device: deviceFromAgent(agent), location: await locate(ip) },
    });
    await touchPresence({ id: userId, lastSeenAt: null });
    const rows = await prisma.session.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: { id: true } });
    const extra = rows.slice(5).map((row) => row.id).filter((id) => id !== sessionId);
    if (extra.length > 0) await prisma.session.deleteMany({ where: { id: { in: extra } } });
  } catch {
    return;
  }
}
