import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { syncPaypalTopUp } from "@/lib/paypal-sync";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const topUpId = url.searchParams.get("topup") ?? "";
  const orderId = url.searchParams.get("token") ?? "";
  const back = new URL("/funds", url.origin);
  const topUp = await prisma.topUp.findUnique({ where: { id: topUpId }, include: { method: true } });
  if (!topUp || topUp.method.provider !== "paypal") return NextResponse.redirect(back);
  if (orderId && orderId !== topUp.reference) {
    await prisma.topUp.update({ where: { id: topUp.id }, data: { reference: orderId } }).catch(() => undefined);
    topUp.reference = orderId;
  }
  if (topUp.status === "pending") await syncPaypalTopUp(topUp);
  return NextResponse.redirect(back);
}
