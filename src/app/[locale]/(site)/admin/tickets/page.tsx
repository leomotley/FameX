import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { ListControls } from "@/components/admin/list-controls";
import { AdminPagination } from "@/components/admin/pagination";
import { PageHeader } from "@/components/admin/page-header";
import { SortHead } from "@/components/admin/sort-head";
import { StatusPill } from "@/components/admin/status-pill";
import { listHref, listState } from "@/lib/admin-list";
import { avatarFor } from "@/lib/avatars";
import { FxImg } from "@/components/fx-img";
import { RoleChip } from "@/components/role-chip";
import { formatShortDateTime } from "@/lib/format";
import { accountRole, supportPriority } from "@/lib/loyalty-levels";
import { ticketNumberLabel } from "@/lib/ticket-number";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

const sortOptions = [
  { value: "updatedAt", dir: "desc" as const, label: "Updated, newest" },
  { value: "updatedAt", dir: "asc" as const, label: "Updated, oldest" },
  { value: "createdAt", dir: "desc" as const, label: "Opened, newest" },
  { value: "createdAt", dir: "asc" as const, label: "Opened, oldest" },
  { value: "subject", dir: "asc" as const, label: "Subject, A to Z" },
  { value: "subject", dir: "desc" as const, label: "Subject, Z to A" },
  { value: "customer", dir: "asc" as const, label: "Customer, A to Z" },
  { value: "customer", dir: "desc" as const, label: "Customer, Z to A" },
  { value: "status", dir: "asc" as const, label: "Status, A to Z" },
  { value: "messages", dir: "desc" as const, label: "Messages, high to low" },
  { value: "messages", dir: "asc" as const, label: "Messages, low to high" },
];

function orderByFor(sort: string, dir: "asc" | "desc"): Prisma.TicketOrderByWithRelationInput {
  if (sort === "customer") return { user: { email: dir } };
  if (sort === "messages") return { messages: { _count: dir } };
  return { [sort]: dir };
}

function tabWhere(tab: string): Prisma.TicketWhereInput {
  if (tab === "open" || tab === "answered" || tab === "closed") return { status: tab };
  return {};
}

function ticketTone(status: string): "neutral" | "success" | "danger" | "warn" | "accent" {
  if (status === "open") return "warn";
  if (status === "answered") return "accent";
  if (status === "closed") return "neutral";
  return "neutral";
}

function ticketLabel(status: string, t: (key: string) => string) {
  if (status === "answered") return t("answered");
  if (status === "closed") return t("closed");
  return t("open");
}

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string; size?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const rawTab = params.tab ?? params.filter;
  const state = listState({ ...params, tab: rawTab }, "updatedAt");
  const sort = sortOptions.some((item) => item.value === state.sort) ? state.sort : "updatedAt";
  const tab = ["", "open", "answered", "closed"].includes(state.tab) ? state.tab : "";
  const where: Prisma.TicketWhereInput = {
    ...tabWhere(tab),
    ...(state.q
      ? {
          OR: [
            { subject: { contains: state.q } },
            { user: { email: { contains: state.q } } },
            ...(/^\d{1,6}$/.test(state.q) ? [{ number: Number(state.q) }] : []),
          ],
        }
      : {}),
  };
  const listStateValue = { ...state, sort, tab, filter: "" };
  const path = "/admin/tickets";
  const priorityQueue = tab === "open";
  const [tickets, total, counts, t] = await Promise.all([
    (async () => {
      const include = { user: true, _count: { select: { messages: true } } } as const;
      if (!priorityQueue) {
        return prisma.ticket.findMany({
          where,
          orderBy: orderByFor(sort, state.dir),
          skip: (state.page - 1) * state.size,
          take: state.size,
          include,
        });
      }
      const rows = await prisma.ticket.findMany({ where, include });
      rows.sort((left, right) => supportPriority(right.user) - supportPriority(left.user) || left.createdAt.getTime() - right.createdAt.getTime());
      return rows.slice((state.page - 1) * state.size, state.page * state.size);
    })(),
    prisma.ticket.count({ where }),
    Promise.all([
      prisma.ticket.count(),
      prisma.ticket.count({ where: tabWhere("open") }),
      prisma.ticket.count({ where: tabWhere("answered") }),
      prisma.ticket.count({ where: tabWhere("closed") }),
    ]),
    getTranslations("support"),
  ]);
  return (
    <section>
      <PageHeader title={t("title")} count={counts[0]} />
      <FilterTabs
        current={tab}
        items={[
          { value: "", label: "All", count: counts[0], href: listHref(path, listStateValue, { tab: "", page: 1 }) },
          { value: "open", label: "Open", count: counts[1], href: listHref(path, listStateValue, { tab: "open", page: 1 }) },
          { value: "answered", label: "Answered", count: counts[2], href: listHref(path, listStateValue, { tab: "answered", page: 1 }) },
          { value: "closed", label: "Closed", count: counts[3], href: listHref(path, listStateValue, { tab: "closed", page: 1 }) },
        ]}
      />
      <ListControls path={path} state={listStateValue} sortOptions={sortOptions} searchLabel="Search subject or customer" />
      <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[56rem] text-left text-sm">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <SortHead label="Subject" column="subject" state={listStateValue} path={path} />
              <SortHead label="Customer" column="customer" state={listStateValue} path={path} />
              <th className="px-3 py-3 font-medium">Role</th>
              <SortHead label="Status" column="status" state={listStateValue} path={path} />
              <SortHead label="Messages" column="messages" state={listStateValue} path={path} />
              <SortHead label="Updated" column="updatedAt" state={listStateValue} path={path} />
              <th className="px-3 py-3 font-medium text-right">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                <td className="max-w-[18rem] truncate px-3 py-3">
                  <Link href={`/admin/tickets/${ticket.id}`} className="text-ink">
                    {ticket.number ? `${ticketNumberLabel(ticket.number)} · ` : ""}{ticket.subject}
                  </Link>
                </td>
                <td className="px-3 py-3">
                  <Link href={`/admin/customers/${ticket.userId}`} className="flex items-center gap-2 text-ink">
                    <FxImg src={ticket.user.image || avatarFor(ticket.user.id)} alt="" width={32} height={32} className="size-8 rounded-full" />
                    <span className="min-w-0 max-w-[12rem] truncate">{ticket.user.email}</span>
                  </Link>
                </td>
                <td className="px-3 py-3">
                  <RoleChip role={accountRole(ticket.user)} />
                </td>
                <td className="px-3 py-3">
                  <StatusPill tone={ticketTone(ticket.status)}>{ticketLabel(ticket.status, t)}</StatusPill>
                </td>
                <td className="px-3 py-3 tabular-nums">{ticket._count.messages}</td>
                <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatShortDateTime(ticket.updatedAt)}</td>
                <td className="px-3 py-3">
                  <div className="flex justify-end">
                    <Link href={`/admin/tickets/${ticket.id}`} className="fx-icon-btn" aria-label={`Open ${ticket.subject}`}>
                      <ChevronRight size={16} strokeWidth={1.5} />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tickets.length === 0 ? <p className="mt-4 text-ink-muted">No tickets yet.</p> : null}
      <AdminPagination path={path} state={listStateValue} total={total} />
    </section>
  );
}
