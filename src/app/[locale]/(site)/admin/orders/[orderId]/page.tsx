import Link from "next/link";
import { Ban, RotateCcw } from "lucide-react";
import { RefundButton } from "@/components/admin/refund-button";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { IconButton } from "@/components/icon-button";
import { customerOrderAction } from "@/lib/actions/admin";
import { catalogueCopy } from "@/lib/catalogue-name";
import { formatDateTime, formatDuration, formatPence } from "@/lib/format";
import { usdCentsToGbpPence } from "@/lib/money";
import { prisma } from "@/lib/db";
import { ledgerViews } from "@/lib/ledger-copy";
import { statusLabel } from "@/lib/status";

const closed = new Set(["Completed", "Partial", "Cancelled", "Refunded", "Failed"]);
const funds = /not enough funds|insufficient funds|not enough balance/i;

export default async function AdminOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const [order, ordersT] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId }, include: { service: true, user: true, refills: { orderBy: { createdAt: "desc" } } } }),
    getTranslations("orders"),
  ]);
  if (!order) notFound();
  const name = catalogueCopy(order.service.nameOverride || order.service.providerName).name;
  const canRefund = order.status !== "Refunded" && order.status !== "Failed";
  const canRefill = Boolean(order.providerOrderId && order.service.refill && (order.status === "Completed" || order.status === "Partial"));
  const canCancel = !closed.has(order.status) && (order.status === "Queued" || order.status === "Sending" || Boolean(order.providerOrderId && order.service.cancel));
  const fulfillment = order.completedAt ? formatDuration(order.completedAt.getTime() - order.createdAt.getTime()) : null;
  const activity = await ledgerViews(
    await prisma.ledgerEntry.findMany({ where: { refType: "order", refId: order.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    "admin",
  );
  const rows = [
    ["Status", statusLabel(order.status, ordersT)],
    ["Customer", order.user.email],
    ["Service", name],
    ["ID", `#${order.service.providerServiceId}`],
    ["Link", order.link || "None"],
    ["Quantity", String(order.quantity)],
    ["Charge", formatPence(order.chargePence)],
    ["Supplier cost", formatPence(usdCentsToGbpPence(order.providerCostUsdCents, order.fxMicros))],
    ["Start count", order.startCount || "None"],
    ["Remains", order.remains || "None"],
    ["Placed", formatDateTime(order.createdAt)],
    ["Fulfilment", fulfillment ?? "Not finished"],
    ["Finished", order.completedAt ? formatDateTime(order.completedAt) : "None"],
  ];
  return (
    <section>
      <Link href="/admin/orders" className="text-sm text-ink-muted">
        Orders
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="h1">{order.number}</h1>
          <p className="mt-2 text-ink-muted">{name}</p>
        </div>
        <div className="flex items-center gap-2">
          {canRefill ? (
            <form action={customerOrderAction}>
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="intent" value="refill" />
              <IconButton label="Request refill">
                <RotateCcw size={16} strokeWidth={1.5} />
              </IconButton>
            </form>
          ) : null}
          {canCancel ? (
            <form action={customerOrderAction}>
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="intent" value="cancel" />
              <IconButton label="Cancel order">
                <Ban size={16} strokeWidth={1.5} />
              </IconButton>
            </form>
          ) : null}
          {canRefund ? <RefundButton id={order.id} /> : null}
        </div>
      </div>
      <dl className="mt-8 grid gap-3">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="break-all">
              {label === "Customer" ? (
                <Link href={`/admin/customers/${order.userId}`}>{value}</Link>
              ) : label === "Link" && order.link ? (
                <a
                  href={/^https?:\/\//i.test(order.link) ? order.link : `https://${order.link}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink-muted underline decoration-line underline-offset-2 hover:text-ink"
                >
                  {order.link}
                </a>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
      {activity.length > 0 ? (
        <div className="mt-8">
          <h2 className="h3">Balance</h2>
          <div className="mt-3 grid gap-2">
            {activity.map((entry) => (
              <p key={entry.id} className="text-sm">
                {entry.title}
                {entry.detail ? <span className="text-ink-muted"> · {entry.detail}</span> : null}
                <span className="text-ink-muted"> · {formatPence(entry.amountPence)} · {formatDateTime(entry.createdAt)}</span>
              </p>
            ))}
          </div>
        </div>
      ) : null}
      {order.providerError && !funds.test(order.providerError) ? <p className="mt-4 text-sm text-danger">{order.providerError}</p> : null}
      {order.refills.length > 0 ? (
        <div className="mt-8">
          <h2 className="h3">Refills</h2>
          <div className="mt-3 grid gap-2">
            {order.refills.map((refill) => (
              <p key={refill.id} className="text-sm text-ink-muted">
                {refill.status} · {formatDateTime(refill.createdAt)}
              </p>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
