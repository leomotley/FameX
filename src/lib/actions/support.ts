"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "../db";
import { clientIp, rateLimit } from "../rate-limit";
import { isStaff } from "../roles";
import { closeDiscordTicket, mirrorTicketMessage, openDiscordTicket, reopenDiscordTicket } from "../discord-tickets";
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
    if (!("error" in opened)) {
      revalidatePath("/support");
      revalidatePath(`/support/${opened.ticketId}`);
      revalidatePath("/admin/tickets");
      return { notice: opened.ticketId };
    }
    if (opened.error?.includes("3 open")) return { error: "support" };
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
  const staff = isStaff(user.role);
  const closing = andClose && staff;
  await mirrorTicketMessage(ticketId, saved.id, user.name || "FameX", body, staff).catch(() => undefined);
  if (staff && ticket.userId !== user.id && !ticket.discordChannelId) {
    notifyUser(ticket.userId, `Reply on ${ticket.subject}`, `${body.slice(0, 500)}\n\nOpen the ticket on famex.media to reply.`);
  }
  if (ticket.discordChannelId && closing) {
    await closeDiscordTicket(ticket.discordChannelId, user.discordId || "").catch(() => undefined);
  } else if (ticket.discordChannelId && ticket.status === "closed") {
    await reopenDiscordTicket(ticket.discordChannelId, user.discordId || "").catch(() => undefined);
  } else {
    await prisma.ticket.update({
      where: { id: ticketId },
      data: { status: closing ? "closed" : staff ? "answered" : "open" },
    });
  }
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
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { discordChannelId: true } });
  if (ticket?.discordChannelId) await reopenDiscordTicket(ticket.discordChannelId, user.discordId || "").catch(() => undefined);
  await prisma.ticket.updateMany({ where: { id: ticketId, status: "closed" }, data: { status: "open" } });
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
  if (ticket.discordChannelId) await closeDiscordTicket(ticket.discordChannelId, user.discordId || "").catch(() => undefined);
  await prisma.ticket.updateMany({ where: { id: ticketId, status: { not: "closed" } }, data: { status: "closed" } });
  revalidatePath(`/support/${ticketId}`);
  revalidatePath("/support");
  revalidatePath("/admin/tickets");
  revalidatePath(`/admin/tickets/${ticketId}`);
}
