import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { closeTicketAction } from "@/lib/actions/support";
import { ReplyForm } from "@/components/ticket-form";
import { ensureAvatar } from "@/lib/avatars";
import { FxImg } from "./fx-img";
import { formatDateTime } from "@/lib/format";
import { discordMentionIds, TicketText } from "@/components/ticket-text";
import { discordTicketUrl, ticketNumberLabel } from "@/lib/ticket-number";
import { prisma } from "@/lib/db";
import { isStaff } from "@/lib/roles";
import { requireUser } from "@/lib/session";

export async function TicketThread({ ticketId }: { ticketId: string }) {
  const user = await requireUser();
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: { messages: { orderBy: { createdAt: "asc" } }, user: true },
  });
  if (!ticket || (ticket.userId !== user.id && !isStaff(user.role))) notFound();
  const authors = await prisma.user.findMany({
    where: { id: { in: [...new Set(ticket.messages.map((message) => message.authorId))] } },
    select: { id: true, name: true, image: true },
  });
  const pictures = new Map(await Promise.all(authors.map(async (author) => [author.id, await ensureAvatar(author.id, author.image)] as const)));
  const mentionIds = [...new Set(ticket.messages.flatMap((message) => discordMentionIds(message.body)))];
  const mentioned = mentionIds.length
    ? await prisma.user.findMany({ where: { discordId: { in: mentionIds } }, select: { discordId: true, name: true, discordName: true } })
    : [];
  const mentionNames = Object.fromEntries(mentioned.filter((person) => person.discordId).map((person) => [person.discordId as string, person.discordName || person.name || "Discord"]));
  const [t, errors] = await Promise.all([getTranslations("support"), getTranslations("errors")]);
  const status = ticket.status === "answered" ? t("answered") : ticket.status === "closed" ? t("closed") : t("open");
  return (
    <section className="max-w-3xl">
      <h1 className="h1">{ticket.number ? `${ticketNumberLabel(ticket.number)} · ` : ""}{ticket.subject}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
        <span>{status}</span>
        {ticket.discordChannelId ? (
          <a href={discordTicketUrl(ticket.discordChannelId)} className="text-ink underline-offset-2 hover:underline">
            Open in Discord
          </a>
        ) : null}
      </p>
      {ticket.discordChannelId ? <p className="mt-2 text-sm text-ink-muted">Replies here show in the Discord ticket, and replies there show here. Anyone in the Discord channel can close it.</p> : null}
      <div className="mt-6 grid gap-3">
        {ticket.messages.map((message) => {
          const mine = message.authorId === user.id;
          const staff = message.authorId !== ticket.userId;
          const who = mine ? t("you") : staff ? t("staff") : ticket.user.name || ticket.user.email;
          const picture = pictures.get(message.authorId);
          const initial = (who || "?").slice(0, 1).toUpperCase();
          return (
            <article key={message.id} className="flex gap-3 rounded-[16px] border border-line bg-surface p-4">
              {picture ? (
                <FxImg src={picture} alt="" width={32} height={32} className="size-8 shrink-0 rounded-full" />
              ) : (
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-bg text-sm">{initial}</span>
              )}
              <div className="min-w-0">
                <p className="text-sm text-ink-muted">{who}</p>
                <div className="mt-2">
                  <TicketText body={message.body} names={mentionNames} />
                </div>
                <p className="mt-3 text-sm text-ink-muted">{formatDateTime(message.createdAt)}</p>
              </div>
            </article>
          );
        })}
      </div>
      {ticket.status !== "closed" ? (
        <div className="mt-6 grid gap-4">
          <ReplyForm ticketId={ticket.id} label={t("reply")} error={errors("support")} />
          <form action={closeTicketAction}>
            <input type="hidden" name="ticketId" value={ticket.id} />
            <button className="fx-btn fx-btn-ghost" type="submit">
              {t("close")}
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
