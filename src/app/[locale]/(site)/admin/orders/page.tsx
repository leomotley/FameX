import { RefreshCw, Undo2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { IconButton } from "@/components/icon-button";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { RowActions } from "@/components/admin/row-actions";
import { refreshOrdersAction, refundOrderAction } from "@/lib/actions/admin";
import { PAGE_SIZE, listState } from "@/lib/admin-list";
import { catalogueCopy } from "@/lib/catalogue-name";
import { formatDateTime, formatPence } from "@/lib/format";
import { prisma } from "@/lib/db";
import { statusLabel } from "@/lib/status";

const sorts = [
  { value: "createdAt", label: "Date" },
  { value: "chargePence", label: "Charge" },
  { value: "number", label: "Number" },
];
const statuses = ["", "Queued", "Pending", "In progress", "Processing", "Completed", "Partial", "Cancelled", "Refunded", "Failed"];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string }>;
}) {
  const state = listState(await searchParams, "createdAt");
  const sort = sorts.some((item) => item.value === state.sort) ? state.sort : "createdAt";
  const status = statuses.includes(state.filter) ? state.filter : "";
  const where = {
    ...(status ? { status } : {}),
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
  const [orders, total, t, ordersT] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { [sort]: state.dir },
      skip: (state.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { service: true, user: true },
    }),
    prisma.order.count({ where }),
    getTranslations("admin"),
    getTranslations("orders"),
  ]);
  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h1 className="h1">{ordersT("title")}</h1>
        <form action={refreshOrdersAction}>
          <IconButton label={t("refresh")}>
            <RefreshCw size={16} strokeWidth={1.5} />
          </IconButton>
        </form>
      </div>
      <ListToolbar
        path="/admin/orders"
        state={{ ...state, sort, filter: status }}
        total={total}
        sorts={sorts}
        filters={statuses.map((item) => ({ value: item, label: item || "All statuses" }))}
        searchLabel={t("search")}
      />
      {orders.length === 0 ? <p className="mt-6 text-ink-muted">{t("emptyOrders")}</p> : null}
      <div className="mt-4 grid gap-2">
        {orders.map((order) => (
          <RowActions
            key={order.id}
            href={`/admin/orders/${order.id}`}
            label={`Actions for order ${order.number}`}
            items={
              order.status === "Refunded" || order.status === "Failed"
                ? []
                : [{ label: "Refund", icon: <Undo2 size={16} strokeWidth={1.5} />, action: refundOrderAction, fields: { id: order.id }, confirm: true, danger: true }]
            }
          >
            <div className="flex justify-between gap-3">
              <span>
                {order.number} · {order.user.email}
              </span>
              <span className="figure">{formatPence(order.chargePence)}</span>
            </div>
            <p className="mt-1 text-sm text-ink-muted">
              {catalogueCopy(order.service.nameOverride || order.service.providerName).name} <span className="figure">#{order.service.providerServiceId}</span> · {statusLabel(order.status, ordersT)} · {formatDateTime(order.createdAt)}
            </p>
          </RowActions>
        ))}
      </div>
    </section>
  );
}
