"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "../db";
import { clientIp, rateLimit } from "../rate-limit";
import { isStaff } from "../roles";
import { requireUser } from "../session";

export type TicketState = { error?: string; notice?: string };

export async function createTicketAction(_state: TicketState, formData: FormData): Promise<TicketState> {
  const user = await requireUser();
  const ip = clientIp(await headers());
  if (!rateLimit(`ticket:${user.id}`, 5, 60 * 60_000).ok || !rateLimit(`ticket-ip:${ip}`, 10, 60 * 60_000).ok) {
    return { error: "support" };
  }
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (subject.length < 3 || subject.length > 120 || body.length < 2 || body.length > 4000) return { error: "support" };
  const ticket = await prisma.ticket.create({
    data: {
      userId: user.id,
      subject,
      messages: { create: { authorId: user.id, body } },
    },
  });
  revalidatePath("/support");
  revalidatePath(`/support/${ticket.id}`);
  return { notice: ticket.id };
}

export async function replyTicketAction(_state: TicketState, formData: FormData): Promise<TicketState> {
  const user = await requireUser();
  const ticketId = String(formData.get("ticketId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const andClose = String(formData.get("andClose") ?? "") === "1";
  if (body.length < 1 || body.length > 4000) return { error: "support" };
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket) return { error: "generic" };
  if (!isStaff(user.role) && ticket.userId !== user.id) return { error: "generic" };
  if (ticket.status === "closed" && !isStaff(user.role)) return { error: "generic" };
  await prisma.ticketMessage.create({ data: { ticketId, authorId: user.id, body } });
  const nextStatus = andClose && isStaff(user.role) ? "closed" : isStaff(user.role) ? "answered" : "open";
  await prisma.ticket.update({
    where: { id: ticketId },
    data: { status: nextStatus },
  });
  revalidatePath(`/support/${ticketId}`);
  revalidatePath("/support");
  revalidatePath("/admin/tickets");
  revalidatePath(`/admin/tickets/${ticketId}`);
  return { notice: "sent" };
}

export async function reopenTicketAction(formData: FormData) {
  const user = await requireUser();
  if (!isStaff(user.role)) return;
  const ticketId = String(formData.get("ticketId") ?? "");
  await prisma.ticket.update({ where: { id: ticketId }, data: { status: "open" } });
  revalidatePath(`/support/${ticketId}`);
  revalidatePath("/support");
  revalidatePath("/admin/tickets");
  revalidatePath(`/admin/tickets/${ticketId}`);
}

export async function closeTicketAction(formData: FormData) {
  const user = await requireUser();
  const ticketId = String(formData.get("ticketId") ?? "");
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket) return;
  if (!isStaff(user.role) && ticket.userId !== user.id) return;
  await prisma.ticket.update({ where: { id: ticketId }, data: { status: "closed" } });
  revalidatePath(`/support/${ticketId}`);
  revalidatePath("/support");
  revalidatePath("/admin/tickets");
  revalidatePath(`/admin/tickets/${ticketId}`);
}
