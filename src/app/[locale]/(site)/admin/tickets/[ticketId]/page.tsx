import Link from "next/link";
import { ChevronLeft, RotateCcw } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StatusPill } from "@/components/admin/status-pill";
import { RoleChip } from "@/components/role-chip";
import { TicketText, discordMentionIds } from "@/components/ticket-text";
import { ReplyForm } from "@/components/ticket-form";
import { closeTicketAction, reopenTicketAction } from "@/lib/actions/support";
import { avatarFor, ensureAvatar } from "@/lib/avatars";
import { FxImg } from "@/components/fx-img";
import { formatShortDateTime } from "@/lib/format";
import { discordTicketUrl, ticketNumberLabel } from "@/lib/ticket-number";
import { prisma } from "@/lib/db";
import { accountRole } from "@/lib/loyalty-levels";
import { isStaff } from "@/lib/roles";
import { requireUser } from "@/lib/session";

function ticketTone(status: string): "neutral" | "success" | "danger" | "warn" | "accent" {
  if (status === "open") return "warn";
  if (status === "answered") return "accent";
  if (status === "closed") return "neutral";
  return "neutral";
}

export default async function AdminTicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const user = await requireUser();
  if (!isStaff(user.role)) notFound();
  const { ticketId } = await params;
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: { messages: { orderBy: { createdAt: "asc" } }, user: true },
  });
  if (!ticket) notFound();

  const authors = await prisma.user.findMany({
    where: { id: { in: [...new Set(ticket.messages.map((message) => message.authorId))] } },
    select: { id: true, name: true, image: true, role: true, loyaltyPence: true, discordRoles: true, discordBoosting: true },
  });
  const pictures = new Map(await Promise.all(authors.map(async (author) => [author.id, await ensureAvatar(author.id, author.image)] as const)));
  const authorMap = new Map(authors.map((author) => [author.id, author]));

  const mentionIds = [...new Set(ticket.messages.flatMap((message) => discordMentionIds(message.body)))];
  const mentioned = mentionIds.length
    ? await prisma.user.findMany({ where: { discordId: { in: mentionIds } }, select: { discordId: true, name: true, discordName: true } })
    : [];
  const mentionNames = Object.fromEntries(mentioned.filter((person) => person.discordId).map((person) => [person.discordId as string, person.discordName || person.name || "Discord"]));
  const [t, errors] = await Promise.all([getTranslations("support"), getTranslations("errors")]);
  const statusLabel = ticket.status === "answered" ? t("answered") : ticket.status === "closed" ? t("closed") : t("open");
  const closed = ticket.status === "closed";
  const customerAvatar = ticket.user.image || avatarFor(ticket.user.id);

  return (
    <section>
      <Link href="/admin/tickets" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft size={16} strokeWidth={1.5} />
        Support
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="h1 min-w-0 break-words">{ticket.number ? `${ticketNumberLabel(ticket.number)} · ` : ""}{ticket.subject}</h1>
          <StatusPill tone={ticketTone(ticket.status)}>{statusLabel}</StatusPill>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {closed ? (
            <form action={reopenTicketAction}>
              <input type="hidden" name="ticketId" value={ticket.id} />
              <button className="fx-btn fx-btn-outline" type="submit">
                <RotateCcw size={16} strokeWidth={1.5} />
                Reopen
              </button>
            </form>
          ) : (
            <form action={closeTicketAction}>
              <input type="hidden" name="ticketId" value={ticket.id} />
              <button className="fx-btn fx-btn-outline" type="submit">
                {t("close")}
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.7fr)]">
        <div className="grid gap-4">
          <div className="grid gap-3">
            {ticket.messages.map((message) => {
              const staff = message.authorId !== ticket.userId;
              const author = authorMap.get(message.authorId);
              const speaker = author ?? (staff ? null : ticket.user);
              const role = speaker ? accountRole(speaker) : null;
              const picture = pictures.get(message.authorId) || avatarFor(message.authorId);
              const name = author?.name || (staff ? "FameX" : ticket.user.name || ticket.user.email);
              return (
                <article key={message.id} className="rounded-[16px] border border-line bg-surface p-4">
                  <div className="flex items-start gap-3">
                    <FxImg src={picture} alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{name}</p>
                        {role ? <RoleChip role={role} /> : null}
                        <p className="text-sm text-ink-muted">{formatShortDateTime(message.createdAt)}</p>
                      </div>
                      <div className="mt-3">
                        <TicketText body={message.body} names={mentionNames} />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="rounded-[16px] border border-line bg-surface p-4">
            <h2 className="h3">Reply</h2>
            <div className="mt-3">
              <ReplyForm
                ticketId={ticket.id}
                label={t("reply")}
                error={errors("support")}
                placeholder="Write a reply"
                note={closed ? "Replying reopens this ticket." : undefined}
                manage
              />
            </div>
          </div>
        </div>

        <aside className="grid gap-4">
          <div className="rounded-[16px] border border-line bg-surface p-4">
            <h2 className="h3">Customer</h2>
            <div className="mt-4 flex items-center gap-3">
              <FxImg src={customerAvatar} alt="" width={48} height={48} className="size-12 rounded-full" />
              <div className="min-w-0">
                <p className="truncate font-medium">{ticket.user.name || "Customer"}</p>
                <p className="mt-1"><RoleChip role={accountRole(ticket.user)} /></p>
                <p className="truncate text-sm text-ink-muted">{ticket.user.email}</p>
              </div>
            </div>
            <Link href={`/admin/customers/${ticket.userId}`} className="fx-btn fx-btn-outline fx-btn-sm mt-4 w-full">
              Open customer
            </Link>
          </div>

          <div className="rounded-[16px] border border-line bg-surface p-4">
            <h2 className="h3">Ticket details</h2>
            <dl className="mt-3 grid gap-0">
              <DetailRow label="Number" value={ticket.number ? ticketNumberLabel(ticket.number) : "Website only"} />
              <DetailRow
                label="Discord"
                value={
                  ticket.discordChannelId ? (
                    <a href={discordTicketUrl(ticket.discordChannelId)} className="text-ink underline-offset-2 hover:underline">
                      Open channel
                    </a>
                  ) : (
                    "Not linked"
                  )
                }
              />
              <DetailRow label="Status" value={<StatusPill tone={ticketTone(ticket.status)}>{statusLabel}</StatusPill>} />
              <DetailRow label="Opened" value={formatShortDateTime(ticket.createdAt)} />
              <DetailRow label="Updated" value={formatShortDateTime(ticket.updatedAt)} />
              <DetailRow label="Messages" value={<span className="tabular-nums">{ticket.messages.length}</span>} />
            </dl>
          </div>
        </aside>
      </div>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-3 last:border-0 sm:grid-cols-[7rem_1fr]">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}
