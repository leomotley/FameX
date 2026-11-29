import { FolderOpen, X } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { RowActions } from "@/components/admin/row-actions";
import { PAGE_SIZE, listState } from "@/lib/admin-list";
import { closeTicketAction, reopenTicketAction } from "@/lib/actions/support";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/db";

const sorts = [
  { value: "updatedAt", label: "Updated" },
  { value: "createdAt", label: "Opened" },
];

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string }>;
}) {
  const state = listState(await searchParams, "updatedAt");
  const sort = sorts.some((item) => item.value === state.sort) ? state.sort : "updatedAt";
  const status = ["open", "answered", "closed"].includes(state.filter) ? state.filter : "";
  const where = {
    ...(status ? { status } : {}),
    ...(state.q ? { OR: [{ subject: { contains: state.q } }, { user: { email: { contains: state.q } } }] } : {}),
  };
  const [tickets, total, t] = await Promise.all([
    prisma.ticket.findMany({
      where,
      orderBy: { [sort]: state.dir },
      skip: (state.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: true },
    }),
    prisma.ticket.count({ where }),
    getTranslations("support"),
  ]);
  return (
    <section>
      <h1 className="h1">{t("title")}</h1>
      <ListToolbar
        path="/admin/tickets"
        state={{ ...state, sort, filter: status }}
        total={total}
        sorts={sorts}
        filters={[
          { value: "", label: "All tickets" },
          { value: "open", label: "Open" },
          { value: "answered", label: "Answered" },
          { value: "closed", label: "Closed" },
        ]}
        searchLabel="Search"
      />
      <div className="mt-4 grid gap-2">
        {tickets.map((ticket) => (
          <RowActions
            key={ticket.id}
            href={`/admin/tickets/${ticket.id}`}
            label={`Actions for ${ticket.subject}`}
            items={[
              ...(ticket.status === "closed"
                ? [{ label: "Reopen", icon: <FolderOpen size={16} strokeWidth={1.5} />, action: reopenTicketAction, fields: { ticketId: ticket.id } }]
                : [{ label: "Close", icon: <X size={16} strokeWidth={1.5} />, action: closeTicketAction, fields: { ticketId: ticket.id } }]),
            ]}
          >
            <p className="truncate">{ticket.subject}</p>
            <p className="mt-1 text-sm text-ink-muted">
              {ticket.user.email} · {formatDate(ticket.updatedAt)} · {ticket.status}
            </p>
          </RowActions>
        ))}
      </div>
    </section>
  );
}
