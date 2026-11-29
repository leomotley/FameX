import { NextResponse } from "next/server";
import { catalogueCopy } from "@/lib/catalogue-name";
import { prisma } from "@/lib/db";
import { formatDateTime, formatPence } from "@/lib/format";
import { ledgerViews } from "@/lib/ledger-copy";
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
  if (!owner || owner.role !== "owner") return new NextResponse("Forbidden", { status: 403 });
  const url = new URL(request.url);
  const userId = url.searchParams.get("user") ?? "";
  const kind = url.searchParams.get("kind") ?? "";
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
