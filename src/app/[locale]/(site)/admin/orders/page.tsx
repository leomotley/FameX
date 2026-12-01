import Link from "next/link";
import { ChevronRight, MoreHorizontal, RefreshCw, Undo2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { ListControls } from "@/components/admin/list-controls";
import { AdminPagination } from "@/components/admin/pagination";
import { PageHeader } from "@/components/admin/page-header";
import { RowActions } from "@/components/admin/row-actions";
import { SortHead } from "@/components/admin/sort-head";
import { StatusPill } from "@/components/admin/status-pill";
import { refreshOrdersAction, refundOrderAction } from "@/lib/actions/admin";
import { listHref, listState } from "@/lib/admin-list";
import { avatarFor } from "@/lib/avatars";
import { FxImg } from "@/components/fx-img";
import { catalogueCopy } from "@/lib/catalogue-name";
import { formatPence, formatShortDateTime } from "@/lib/format";
import { prisma } from "@/lib/db";
import { statusLabel } from "@/lib/status";
import type { Prisma } from "@prisma/client";

const sortOptions = [
  { value: "createdAt", dir: "desc" as const, label: "Date, newest" },
  { value: "createdAt", dir: "asc" as const, label: "Date, oldest" },
  { value: "number", dir: "desc" as const, label: "Number, high to low" },
  { value: "number", dir: "asc" as const, label: "Number, low to high" },
  { value: "customer", dir: "asc" as const, label: "Customer, A to Z" },
  { value: "customer", dir: "desc" as const, label: "Customer, Z to A" },
  { value: "service", dir: "asc" as const, label: "Service, A to Z" },
  { value: "service", dir: "desc" as const, label: "Service, Z to A" },
  { value: "chargePence", dir: "desc" as const, label: "Charge, high to low" },
  { value: "chargePence", dir: "asc" as const, label: "Charge, low to high" },
  { value: "quantity", dir: "desc" as const, label: "Quantity, high to low" },
  { value: "quantity", dir: "asc" as const, label: "Quantity, low to high" },
  { value: "status", dir: "asc" as const, label: "Status, A to Z" },
  { value: "status", dir: "desc" as const, label: "Status, Z to A" },
  { value: "link", dir: "asc" as const, label: "Link, A to Z" },
  { value: "updatedAt", dir: "desc" as const, label: "Updated, newest" },
  { value: "updatedAt", dir: "asc" as const, label: "Updated, oldest" },
];

const pendingStatuses = ["Queued", "Pending", "Sending", "In progress", "Processing"];

function tabWhere(tab: string): Prisma.OrderWhereInput {
  if (tab === "pending") return { status: { in: pendingStatuses } };
  if (tab === "partial") return { status: "Partial" };
  if (tab === "completed") return { status: "Completed" };
  if (tab === "failed") return { status: "Failed" };
  if (tab === "cancelled") return { status: { in: ["Cancelled", "Canceled"] } };
  if (tab === "refunded") return { status: "Refunded" };
  return {};
}

function orderByFor(sort: string, dir: "asc" | "desc"): Prisma.OrderOrderByWithRelationInput {
  if (sort === "customer") return { user: { email: dir } };
  if (sort === "service") return { service: { providerName: dir } };
  return { [sort]: dir };
}

function statusTone(status: string): "neutral" | "success" | "danger" | "warn" | "accent" {
  if (status === "Completed") return "success";
  if (status === "Partial") return "warn";
  if (status === "Failed" || status === "Cancelled" || status === "Canceled") return "danger";
  if (status === "Refunded") return "neutral";
  if (pendingStatuses.includes(status)) return "warn";
  return "neutral";
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string; size?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const rawTab = params.tab ?? params.filter;
  const state = listState({ ...params, tab: rawTab }, "createdAt");
  const sort = sortOptions.some((item) => item.value === state.sort) ? state.sort : "createdAt";
  const tab = ["", "pending", "partial", "completed", "failed", "cancelled", "refunded"].includes(state.tab) ? state.tab : "";
  const where: Prisma.OrderWhereInput = {
    ...tabWhere(tab),
    ...(state.q
      ? {
          OR: [
            { link: { contains: state.q } },
            { user: { email: { contains: state.q } } },
            ...(Number.isInteger(Number(state.q)) ? [{ number: Number(state.q) }] : []),
          ],
        }
      : {}),
  };
  const listStateValue = { ...state, sort, tab, filter: "" };
  const path = "/admin/orders";
  const [orders, total, counts, t, ordersT] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: orderByFor(sort, state.dir),
      skip: (state.page - 1) * state.size,
      take: state.size,
      include: { service: true, user: true },
    }),
    prisma.order.count({ where }),
    Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: tabWhere("pending") }),
      prisma.order.count({ where: tabWhere("partial") }),
      prisma.order.count({ where: tabWhere("completed") }),
      prisma.order.count({ where: tabWhere("failed") }),
      prisma.order.count({ where: tabWhere("cancelled") }),
      prisma.order.count({ where: tabWhere("refunded") }),
    ]),
    getTranslations("admin"),
    getTranslations("orders"),
  ]);
  return (
    <section>
      <PageHeader
        title={ordersT("title")}
        count={counts[0]}
        actions={
          <form action={refreshOrdersAction}>
            <button className="fx-btn fx-btn-outline fx-btn-sm" type="submit">
              <RefreshCw size={16} strokeWidth={1.5} />
              {t("refresh")}
            </button>
          </form>
        }
      />
      <FilterTabs
        current={tab}
        items={[
          { value: "", label: "All", count: counts[0], href: listHref(path, listStateValue, { tab: "", page: 1 }) },
          { value: "pending", label: "Pending", count: counts[1], href: listHref(path, listStateValue, { tab: "pending", page: 1 }) },
          { value: "partial", label: "Partial", count: counts[2], href: listHref(path, listStateValue, { tab: "partial", page: 1 }) },
          { value: "completed", label: "Completed", count: counts[3], href: listHref(path, listStateValue, { tab: "completed", page: 1 }) },
          { value: "failed", label: "Failed", count: counts[4], href: listHref(path, listStateValue, { tab: "failed", page: 1 }) },
          { value: "cancelled", label: "Cancelled", count: counts[5], href: listHref(path, listStateValue, { tab: "cancelled", page: 1 }) },
          { value: "refunded", label: "Refunded", count: counts[6], href: listHref(path, listStateValue, { tab: "refunded", page: 1 }) },
        ]}
      />
      <ListControls path={path} state={listStateValue} sortOptions={sortOptions} searchLabel="Search order, customer or link" />
      <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[72rem] text-left text-sm">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <SortHead label="Order #" column="number" state={listStateValue} path={path} />
              <SortHead label="Customer" column="customer" state={listStateValue} path={path} />
              <SortHead label="Service" column="service" state={listStateValue} path={path} />
              <SortHead label="Link" column="link" state={listStateValue} path={path} />
              <SortHead label="Qty" column="quantity" state={listStateValue} path={path} className="text-right" />
              <SortHead label="Charge" column="chargePence" state={listStateValue} path={path} className="text-right" />
              <SortHead label="Status" column="status" state={listStateValue} path={path} />
              <SortHead label="Date" column="createdAt" state={listStateValue} path={path} />
              <th className="px-3 py-3 font-medium text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const serviceName = catalogueCopy(order.service.nameOverride || order.service.providerName).name;
              const canRefund = order.status !== "Refunded" && order.status !== "Failed";
              return (
                <tr key={order.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                  <td className="px-3 py-3 tabular-nums">
                    <Link href={`/admin/orders/${order.id}`} className="text-ink">
                      #{order.number}
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <Link href={`/admin/customers/${order.userId}`} className="flex items-center gap-2 text-ink">
                      <FxImg src={order.user.image || avatarFor(order.user.id)} alt="" width={32} height={32} className="size-8 rounded-full" />
                      <span className="min-w-0 max-w-[12rem] truncate">{order.user.email}</span>
                    </Link>
                  </td>
                  <td className="max-w-[14rem] px-3 py-3">
                    <p className="truncate">{serviceName}</p>
                    <p className="figure mt-0.5 text-xs text-ink-muted">#{order.service.providerServiceId}</p>
                  </td>
                  <td className="max-w-[12rem] px-3 py-3">
                    {order.link ? (
                      <a
                        href={/^https?:\/\//i.test(order.link) ? order.link : `https://${order.link}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate text-ink-muted underline decoration-line underline-offset-2 hover:text-ink"
                        title={order.link}
                      >
                        {order.link.replace(/^https?:\/\//, "")}
                      </a>
                    ) : (
                      <span className="text-ink-muted">None</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{order.quantity}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <span className="figure">{formatPence(order.chargePence)}</span>
                  </td>
                  <td className="px-3 py-3">
                    <StatusPill tone={statusTone(order.status)}>{statusLabel(order.status, ordersT)}</StatusPill>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatShortDateTime(order.createdAt)}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {canRefund ? (
                        <RowActions
                          plain
                          label={`Actions for order ${order.number}`}
                          items={[
                            { label: "Open order", href: `/admin/orders/${order.id}` },
                            {
                              label: "Refund",
                              icon: <Undo2 size={16} strokeWidth={1.5} />,
                              action: refundOrderAction,
                              fields: { id: order.id },
                              confirm: true,
                              danger: true,
                            },
                          ]}
                        >
                          <MoreHorizontal size={16} strokeWidth={1.5} />
                        </RowActions>
                      ) : null}
                      <Link href={`/admin/orders/${order.id}`} className="fx-icon-btn" aria-label={`Open order ${order.number}`}>
                        <ChevronRight size={16} strokeWidth={1.5} />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {orders.length === 0 ? <p className="mt-4 text-ink-muted">{t("emptyOrders")}</p> : null}
      <AdminPagination path={path} state={listStateValue} total={total} />
    </section>
  );
}
