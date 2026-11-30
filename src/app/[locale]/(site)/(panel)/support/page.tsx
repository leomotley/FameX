import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/page-head";
import { TicketForm } from "@/components/ticket-form";
import { formatDate } from "@/lib/format";
import { ticketNumberLabel } from "@/lib/ticket-number";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function SupportPage() {
  const user = await requireUser();
  const [tickets, t, errors] = await Promise.all([
    prisma.ticket.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } }),
    getTranslations("support"),
    getTranslations("errors"),
  ]);
  return (
    <section>
      <PageHead title={t("title")} balancePence={user.balancePence} />
      <div className="mt-6 grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <h2 className="hidden text-sm font-medium md:block">New ticket</h2>
          <div className="md:mt-4">
            <TicketForm labels={{ subject: t("subject"), message: t("message"), send: t("send") }} error={errors("support")} />
          </div>
        </article>
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium">Your tickets</h2>
          {tickets.length === 0 ? <p className="mt-4 text-ink-muted">{t("empty")}</p> : null}
          {tickets.map((ticket) => (
            <Link key={ticket.id} href={`/support/${ticket.id}`} className="flex flex-col items-start gap-1 border-b border-line py-4 last:border-0 md:flex-row md:items-center md:justify-between">
              <span>
                <span className="block text-sm font-medium">{ticket.number ? `${ticketNumberLabel(ticket.number)} · ` : ""}{ticket.subject}</span>
                <span className="text-xs text-ink-muted">{formatDate(ticket.updatedAt)}</span>
              </span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${ticket.status === "open" ? "bg-accent text-accent-ink" : "bg-surface-raised text-ink-muted"}`}>
                {ticket.status === "answered" ? t("answered") : ticket.status === "closed" ? t("closed") : t("open")}
              </span>
            </Link>
          ))}
        </article>
      </div>
    </section>
  );
}
