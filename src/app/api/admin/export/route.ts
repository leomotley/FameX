import { NextResponse } from "next/server";
import { catalogueCopy } from "@/lib/catalogue-name";
import { prisma } from "@/lib/db";
import { formatDateTime, formatPence } from "@/lib/format";
import { ledgerViews } from "@/lib/ledger-copy";
import { isStaff } from "@/lib/roles";
import { getRealUser } from "@/lib/session";

function csv(rows: string[][]) {
  return rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\r\n");
}

function pageOf(kind: string) {
  return new NextResponse(csv([["Nothing to export."]]), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}.csv"` },
  });
}

export async function GET(request: Request) {
  const owner = await getRealUser();
  if (!owner || !isStaff(owner.role)) return new NextResponse("Forbidden", { status: 403 });
  const url = new URL(request.url);
  const userId = url.searchParams.get("user") ?? "";
  const kind = url.searchParams.get("kind") ?? "";

  if (kind === "customers") {
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
    const filter = url.searchParams.get("filter") ?? "";
    const ids = (url.searchParams.get("ids") ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 5000);
    const advanced = filter.includes(":");
    const parts = Object.fromEntries(
      filter
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const [key, value] = part.split(":");
          return [key, value];
        }),
    );
    const where = {
      ...(ids.length ? { id: { in: ids } } : {}),
      ...(q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }, { signupIp: { contains: q } }, { discordName: { contains: q } }] } : {}),
      ...(!ids.length && !advanced && filter !== "owner"
        ? {
            OR: [
              { role: { in: ["customer", "helper", "reseller", "admin", "owner"] } },
              { role: { contains: "helper" } },
              { role: { contains: "reseller" } },
              { role: { contains: "admin" } },
            ],
          }
        : {}),
      ...(!ids.length && filter === "owner" ? { role: "owner" } : {}),
      ...(!ids.length && !advanced && filter === "banned" ? { banned: true } : {}),
      ...(!ids.length && !advanced && filter === "disabled" ? { disabled: true } : {}),
      ...(!ids.length && !advanced && filter === "verified" ? { emailVerified: true } : {}),
      ...(!ids.length && !advanced && filter === "unverified" ? { emailVerified: false } : {}),
      ...(!ids.length && !advanced && filter === "2fa" ? { twoFactorEnabled: true } : {}),
      ...(!ids.length && advanced && parts.email === "verified" ? { emailVerified: true } : {}),
      ...(!ids.length && advanced && parts.email === "unverified" ? { emailVerified: false } : {}),
      ...(!ids.length && advanced && parts.twoFactor === "on" ? { twoFactorEnabled: true } : {}),
      ...(!ids.length && advanced && parts.twoFactor === "off" ? { twoFactorEnabled: false } : {}),
      ...(!ids.length && advanced && parts.balance === "has" ? { balancePence: { gt: 0 } } : {}),
      ...(!ids.length && advanced && parts.balance === "empty" ? { balancePence: { lte: 0 } } : {}),
      ...(!ids.length && advanced && parts.access === "suspended" ? { OR: [{ banned: true }, { disabled: true }] } : {}),
      ...(!ids.length && (filter === "unverified" || filter === "balance" || filter === "2fa" || filter === "suspended" || filter === "" || advanced) ? {} : {}),
    };
    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 20000,
      include: { _count: { select: { orders: true, sessions: true } } },
    });
    const body = csv([
      ["Name", "Email", "Role", "Balance", "Joined", "Sign-up IP", "Email verified", "2FA", "Discord", "Referral code", "Orders", "Sessions", "Sign-in blocked", "Orders off", "Updated"],
      ...users.map((user) => [
        user.name,
        user.email,
        user.role,
        formatPence(user.balancePence),
        formatDateTime(user.createdAt),
        user.signupIp || "",
        user.emailVerified ? "Yes" : "No",
        user.twoFactorEnabled ? "Yes" : "No",
        user.discordName || user.discordId || "",
        user.referralCode,
        String(user._count.orders),
        String(user._count.sessions),
        user.banned ? "Yes" : "No",
        user.disabled ? "Yes" : "No",
        formatDateTime(user.updatedAt),
      ]),
    ]);
    return new NextResponse(body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="famex-customers.csv"` },
    });
  }

  if (kind === "payments") {
    const topUps = await prisma.topUp.findMany({
      orderBy: { createdAt: "desc" },
      take: 20000,
      include: { user: true, method: true },
    });
    const body = csv([
      ["Customer", "Email", "Method", "Amount", "Fee", "Status", "Reference", "Requested", "Decided", "Rejection"],
      ...topUps.map((topUp) => [
        topUp.user.name,
        topUp.user.email,
        topUp.method.name,
        formatPence(topUp.amountPence),
        formatPence(topUp.feePence),
        topUp.status,
        topUp.reference,
        formatDateTime(topUp.createdAt),
        topUp.decidedAt ? formatDateTime(topUp.decidedAt) : "",
        topUp.rejectReason || "",
      ]),
    ]);
    return new NextResponse(body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="famex-payments.csv"` },
    });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return pageOf(kind || "export");
  const stamp = user.email.replace(/[^\w.@-]+/g, "");

  if (kind === "ledger") {
    const entries = await prisma.ledgerEntry.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 5000 });
    const views = await ledgerViews(entries, "admin");
    const body = csv([
      ["Date", "Title", "Detail", "Amount"],
      ...views.map((entry) => [formatDateTime(entry.createdAt), entry.title, entry.detail, formatPence(entry.amountPence)]),
    ]);
    return new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${stamp}-ledger.csv"` } });
  }

  if (kind === "orders") {
    const orders = await prisma.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 5000, include: { service: true } });
    const body = csv([
      ["Number", "Date", "Service", "Service ID", "Status", "Charge", "Link"],
      ...orders.map((order) => [
        String(order.number),
        formatDateTime(order.createdAt),
        catalogueCopy(order.service.nameOverride || order.service.providerName).name,
        String(order.service.providerServiceId),
        order.status,
        formatPence(order.chargePence),
        order.link,
      ]),
    ]);
    return new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${stamp}-orders.csv"` } });
  }

  if (kind === "rewards") {
    const claims = await prisma.rewardClaim.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 5000 });
    const body = csv([
      ["Date", "Day", "Streak", "Amount"],
      ...claims.map((claim) => [formatDateTime(claim.createdAt), claim.day, String(claim.streak), formatPence(claim.amountPence)]),
    ]);
    return new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${stamp}-rewards.csv"` } });
  }

  if (kind === "sessions") {
    const sessions = await prisma.session.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 5000 });
    const body = csv([
      ["Date", "Device", "Location", "IP"],
      ...sessions.map((session) => [formatDateTime(session.createdAt), session.device || "", session.location || "", session.ipAddress || ""]),
    ]);
    return new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${stamp}-sessions.csv"` } });
  }

  return pageOf("export");
}
