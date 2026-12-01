import { getTranslations } from "next-intl/server";
import { OrdersBoard } from "@/components/orders-board";
import { PageHead } from "@/components/page-head";
import { catalogueCopy } from "@/lib/catalogue-name";
import { formatCompactDate, formatCount, formatPence } from "@/lib/format";
import { syncOrders } from "@/lib/orders";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { statusLabel } from "@/lib/status";
import { CancelOrder } from "@/components/cancel-order";
import { refillAction } from "@/lib/actions/orders";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  await syncOrders({ userId: user.id }).catch(() => undefined);
  const [orders, t] = await Promise.all([
    prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50, include: { service: true } }),
    getTranslations("orders"),
  ]);
  const selected = params.order ? orders.find((order) => String(order.number) === params.order) : undefined;
  return (
    <section>
      <PageHead title={t("title")} balancePence={user.balancePence} />
      <div className="mt-6">
        <OrdersBoard
          empty={t("empty")}
          orders={orders.map((order) => {
            const copy = catalogueCopy(order.service.nameOverride || order.service.providerName);
            return {
              id: order.id,
              number: order.number,
              name: copy.name,
              platform: copy.platform,
              link: order.link,
              quantity: formatCount(order.quantity),
              charge: formatPence(order.chargePence),
              status: statusLabel(order.status, t),
              bucket: bucket(order.status),
              date: when(order.createdAt),
            };
          })}
        />
      </div>
      {selected ? (
        <aside className="mt-4 max-w-md rounded-[16px] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium">#{selected.number}</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">Service</dt><dd>#{selected.service.providerServiceId}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">{t("status")}</dt><dd>{statusLabel(selected.status, t)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">{t("charge")}</dt><dd>{formatPence(selected.chargePence)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">{t("start")}</dt><dd>{selected.startCount ?? "-"}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">{t("remains")}</dt><dd>{selected.remains ?? "-"}</dd></div>
          </dl>
          {selected.link ? (
            <a
              href={/^https?:\/\//i.test(selected.link) ? selected.link : `https://${selected.link}`}
              target="_blank"
              rel="noreferrer"
              className="mt-4 block break-all text-sm text-ink-muted underline decoration-line underline-offset-2 hover:text-ink"
            >
              {selected.link}
            </a>
          ) : null}
          {selected.providerError && !/not enough funds|insufficient funds|not enough balance/i.test(selected.providerError) ? <p className="mt-3 text-sm text-danger">{selected.providerError}</p> : null}
          <div className="mt-6 flex flex-col gap-3">
            {selected.service.refill && (selected.status === "Completed" || selected.status === "Partial") ? (
              <form action={refillAction.bind(null, selected.number)}>
                <button className="fx-btn fx-btn-outline w-full">{t("refill")}</button>
              </form>
            ) : null}
            {(selected.status === "Queued" || selected.status === "Sending" || (selected.service.cancel && selected.providerOrderId)) &&
            !["Completed", "Partial", "Canceled", "Cancelled", "Refunded", "Failed"].includes(selected.status) ? (
              <CancelOrder number={selected.number} label={t("confirmCancel")} />
            ) : null}
          </div>
        </aside>
      ) : null}
    </section>
  );
}

function bucket(status: string): "progress" | "completed" | "cancelled" {
  if (["Canceled", "Cancelled", "Refunded", "Failed"].includes(status)) return "cancelled";
  if (status === "Completed" || status === "Partial") return "completed";
  return "progress";
}

function when(date: Date) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((start.getTime() - day.getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return formatCompactDate(date);
}
