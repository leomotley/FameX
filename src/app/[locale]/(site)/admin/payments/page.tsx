import Link from "next/link";
import { after } from "next/server";
import { Check, ChevronRight, CreditCard, Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { avatarFor } from "@/lib/avatars";
import { FxImg } from "@/components/fx-img";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { ListControls } from "@/components/admin/list-controls";
import { AdminPagination } from "@/components/admin/pagination";
import { PageHeader } from "@/components/admin/page-header";
import { SortHead } from "@/components/admin/sort-head";
import { StatusPill } from "@/components/admin/status-pill";
import { decideTopUpAction } from "@/lib/actions/funds";
import { syncPendingPaypalTopUps } from "@/lib/paypal-sync";
import { listHref, listState, type ListState } from "@/lib/admin-list";
import { formatPence, formatShortDateTime } from "@/lib/format";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

const sortOptions = [
  { value: "createdAt", dir: "desc" as const, label: "Newest first" },
  { value: "createdAt", dir: "asc" as const, label: "Oldest first" },
  { value: "amountPence", dir: "desc" as const, label: "Amount, high to low" },
  { value: "amountPence", dir: "asc" as const, label: "Amount, low to high" },
  { value: "status", dir: "asc" as const, label: "Status, A to Z" },
  { value: "reference", dir: "asc" as const, label: "Reference, A to Z" },
  { value: "customer", dir: "asc" as const, label: "Customer, A to Z" },
  { value: "method", dir: "asc" as const, label: "Method, A to Z" },
];

function orderByFor(sort: string, dir: "asc" | "desc"): Prisma.TopUpOrderByWithRelationInput {
  if (sort === "customer") return { user: { email: dir } };
  if (sort === "method") return { method: { name: dir } };
  return { [sort]: dir };
}

function londonBounds() {
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
  const month = day.slice(0, 7);
  return {
    startToday: new Date(`${day}T00:00:00Z`),
    startMonth: new Date(`${month}-01T00:00:00Z`),
  };
}

function withMethod(href: string, methodId: string) {
  if (!methodId) return href;
  return `${href}${href.includes("?") ? "&" : "?"}method=${methodId}`;
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string; size?: string; tab?: string; method?: string }>;
}) {
  after(() => syncPendingPaypalTopUps());
  const params = await searchParams;
  const rawFilter = params.tab ?? params.filter;
  const state = listState({ ...params, filter: rawFilter === undefined ? "pending" : rawFilter }, "createdAt");
  const sort = sortOptions.some((item) => item.value === state.sort) ? state.sort : "createdAt";
  const tab = ["pending", "approved", "rejected", ""].includes(state.filter) ? state.filter : "pending";
  const listStateValue: ListState = { ...state, sort, filter: tab, tab: "" };
  const path = "/admin/payments";
  const methodId = params.method ?? "";
  const { startToday, startMonth } = londonBounds();

  const where: Prisma.TopUpWhereInput = {
    ...(tab ? { status: tab } : {}),
    ...(methodId ? { methodId } : {}),
    ...(state.q ? { OR: [{ reference: { contains: state.q } }, { user: { email: { contains: state.q } } }] } : {}),
  };

  const [methods, topUps, total, counts, waitingSum, approvedToday, approvedMonth, rejectedMonth, t] = await Promise.all([
    prisma.paymentMethod.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.topUp.findMany({
      where,
      orderBy: orderByFor(sort, state.dir),
      skip: (state.page - 1) * state.size,
      take: state.size,
      include: { user: true, method: true },
    }),
    prisma.topUp.count({ where }),
    Promise.all([
      prisma.topUp.count({ where: { status: "pending" } }),
      prisma.topUp.count({ where: { status: "approved" } }),
      prisma.topUp.count({ where: { status: "rejected" } }),
      prisma.topUp.count(),
    ]),
    prisma.topUp.aggregate({ where: { status: "pending" }, _sum: { amountPence: true }, _count: true }),
    prisma.topUp.aggregate({ where: { status: "approved", decidedAt: { gte: startToday } }, _sum: { amountPence: true }, _count: true }),
    prisma.topUp.aggregate({ where: { status: "approved", decidedAt: { gte: startMonth } }, _sum: { amountPence: true }, _count: true }),
    prisma.topUp.aggregate({ where: { status: "rejected", decidedAt: { gte: startMonth } }, _sum: { amountPence: true }, _count: true }),
    getTranslations("admin"),
  ]);

  return (
    <section>
      <PageHeader
        title="Payments"
        actions={
          <>
            <Link className="fx-btn fx-btn-outline fx-btn-sm" href="/api/admin/export?kind=payments">
              <Download size={16} strokeWidth={1.5} />
              Export
            </Link>
            <Link className="fx-btn fx-btn-outline fx-btn-sm" href="/admin/payments/methods">
              <CreditCard size={16} strokeWidth={1.5} />
              Payment methods
            </Link>
          </>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Waiting" value={formatPence(waitingSum._sum.amountPence ?? 0)} detail={`${waitingSum._count} top-up${waitingSum._count === 1 ? "" : "s"}`} />
        <StatCard label="Approved today" value={formatPence(approvedToday._sum.amountPence ?? 0)} detail={`${approvedToday._count} top-up${approvedToday._count === 1 ? "" : "s"}`} />
        <StatCard label="Approved this month" value={formatPence(approvedMonth._sum.amountPence ?? 0)} detail={`${approvedMonth._count} top-ups`} />
        <StatCard label="Rejected this month" value={formatPence(rejectedMonth._sum.amountPence ?? 0)} detail={`${rejectedMonth._count} top-ups`} />
      </div>

      <FilterTabs
        current={tab}
        items={[
          { value: "pending", label: "Needs review", count: counts[0], href: withMethod(listHref(path, listStateValue, { filter: "pending", page: 1 }), methodId) },
          { value: "approved", label: "Approved", count: counts[1], href: withMethod(listHref(path, listStateValue, { filter: "approved", page: 1 }), methodId) },
          { value: "rejected", label: "Rejected", count: counts[2], href: withMethod(listHref(path, listStateValue, { filter: "rejected", page: 1 }), methodId) },
          { value: "", label: "All", count: counts[3], href: withMethod(listHref(path, listStateValue, { filter: "", page: 1 }), methodId) },
        ]}
      />

      <ListControls path={path} state={listStateValue} sortOptions={sortOptions} searchLabel="Search reference or customer" />

      <div className="mt-3 flex flex-wrap gap-2">
        <Link className={`rounded-full px-3 py-1.5 text-sm ${!methodId ? "bg-accent text-accent-ink" : "bg-surface text-ink-muted"}`} href={listHref(path, listStateValue, { page: 1 })}>
          All methods
        </Link>
        {methods.map((method) => (
          <Link
            key={method.id}
            className={`rounded-full px-3 py-1.5 text-sm ${methodId === method.id ? "bg-accent text-accent-ink" : "bg-surface text-ink-muted"}`}
            href={withMethod(listHref(path, listStateValue, { page: 1 }), method.id)}
          >
            {method.name}
          </Link>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[64rem] text-left text-sm">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <SortHead label="Customer" column="customer" state={listStateValue} path={path} />
              <SortHead label="Method" column="method" state={listStateValue} path={path} />
              <SortHead label="Amount" column="amountPence" state={listStateValue} path={path} className="text-right" />
              <SortHead label="Reference" column="reference" state={listStateValue} path={path} />
              <SortHead label="Requested" column="createdAt" state={listStateValue} path={path} />
              <SortHead label="Status" column="status" state={listStateValue} path={path} />
              <th className="px-3 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {topUps.map((topUp) => {
              const waiting = topUp.status === "pending";
              const paypalPending = waiting && topUp.method.provider === "paypal";
              return (
                <tr key={topUp.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                  <td className="px-3 py-3">
                    <Link href={`/admin/customers/${topUp.userId}`} className="flex items-center gap-2 text-ink">
                      <FxImg src={topUp.user.image || avatarFor(topUp.user.id)} alt="" width={32} height={32} className="size-8 rounded-full" />
                      <span className="min-w-0 truncate">{topUp.user.email}</span>
                    </Link>
                  </td>
                  <td className="px-3 py-3">{topUp.method.name}</td>
                  <td className="px-3 py-3 text-right">
                    <span className="figure">{formatPence(topUp.amountPence)}</span>
                  </td>
                  <td className="max-w-[12rem] truncate px-3 py-3">
                    <Link href={`/admin/payments/${topUp.id}`} className="text-ink">
                      {topUp.reference}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatShortDateTime(topUp.createdAt)}</td>
                  <td className="px-3 py-3">
                    {waiting ? (
                      <StatusPill tone="warn">{paypalPending ? "Waiting" : "Needs review"}</StatusPill>
                    ) : topUp.status === "rejected" ? (
                      <StatusPill tone="danger">Rejected</StatusPill>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-ink-muted">
                        <Check size={14} strokeWidth={1.5} />
                        Approved
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {waiting && !paypalPending ? (
                        <>
                          <form action={decideTopUpAction}>
                            <input type="hidden" name="id" value={topUp.id} />
                            <input type="hidden" name="decision" value="approve" />
                            <button className="fx-btn fx-btn-primary fx-btn-sm">Approve</button>
                          </form>
                          <form action={decideTopUpAction}>
                            <input type="hidden" name="id" value={topUp.id} />
                            <input type="hidden" name="decision" value="reject" />
                            <input type="hidden" name="reason" value="Rejected by admin" />
                            <button className="fx-btn fx-btn-outline fx-btn-sm">Reject</button>
                          </form>
                        </>
                      ) : (
                        <Link href={`/admin/payments/${topUp.id}`} className="fx-icon-btn" aria-label="Open payment">
                          <ChevronRight size={16} strokeWidth={1.5} />
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {topUps.length === 0 ? <p className="mt-4 text-ink-muted">{t("emptyTopups")}</p> : null}
      <AdminPagination path={path} state={listStateValue} total={total} />
    </section>
  );
}

function StatCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-[16px] border border-line bg-surface px-4 py-3">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="figure mt-1 text-lg">{value}</p>
      <p className="mt-1 text-xs text-ink-muted">{detail}</p>
    </div>
  );
}
