"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "../db";
import { clientIp, rateLimit } from "../rate-limit";
import { isStaff } from "../roles";
import { mirrorTicketMessage, openDiscordTicket, setDiscordTicketLock } from "../discord-tickets";
import { notifyUser } from "../discord-notify";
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
  const linked = await prisma.user.findUnique({ where: { id: user.id }, select: { discordId: true, name: true } });
  if (linked?.discordId) {
    const opened = await openDiscordTicket({ userId: user.id, discordId: linked.discordId, username: linked.name || "member", subject, body });
    if ("error" in opened) return { error: "support" };
    revalidatePath("/support");
    revalidatePath(`/support/${opened.ticketId}`);
    revalidatePath("/admin/tickets");
    return { notice: opened.ticketId };
  }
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
  const saved = await prisma.ticketMessage.create({ data: { ticketId, authorId: user.id, body } });
  const nextStatus = andClose && isStaff(user.role) ? "closed" : isStaff(user.role) ? "answered" : "open";
  await prisma.ticket.update({
    where: { id: ticketId },
    data: { status: nextStatus },
  });
  const staff = isStaff(user.role);
  await mirrorTicketMessage(ticketId, saved.id, user.name || "FameX", body, staff).catch(() => undefined);
  if (staff && ticket.userId !== user.id && !ticket.discordChannelId) {
    notifyUser(ticket.userId, `Reply on ${ticket.subject}`, `${body.slice(0, 500)}\n\nOpen the ticket on famex.media to reply.`);
  }
  if (andClose && staff && ticket.discordChannelId) await setDiscordTicketLock(ticket.discordChannelId, true).catch(() => undefined);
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
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { discordChannelId: true } });
  if (ticket?.discordChannelId) await setDiscordTicketLock(ticket.discordChannelId, false).catch(() => undefined);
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
  if (ticket.discordChannelId) await setDiscordTicketLock(ticket.discordChannelId, true).catch(() => undefined);
  revalidatePath(`/support/${ticketId}`);
  revalidatePath("/support");
  revalidatePath("/admin/tickets");
  revalidatePath(`/admin/tickets/${ticketId}`);
}
