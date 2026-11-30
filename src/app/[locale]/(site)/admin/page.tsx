import Link from "next/link";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { Bars } from "@/components/admin/bars";
import { PageHeader } from "@/components/admin/page-header";
import { catalogueCopy } from "@/lib/catalogue-name";
import { formatDuration, formatPence } from "@/lib/format";
import { usdCentsToGbpPence } from "@/lib/money";
import { prisma } from "@/lib/db";
import { syncPendingPaypalTopUps } from "@/lib/paypal-sync";
import { providerBalance } from "@/lib/services";
import { statusLabel } from "@/lib/status";

function formatProviderAmount(balance: string, currency: string) {
  const value = Number(balance);
  if (!Number.isFinite(value)) return balance;
  const text = value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "") || "0";
  return currency === "USD" ? `$${text}` : `${text} ${currency}`;
}

function since(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function dayKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(date);
}

function lastDays(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - (count - 1 - index));
    return {
      key: dayKey(date),
      label: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" }).format(date),
    };
  });
}

function windowStats(orders: { createdAt: Date; chargePence: number; providerCostUsdCents: number; fxMicros: number }[], from: Date) {
  const rows = orders.filter((order) => order.createdAt >= from);
  const charges = rows.reduce((sum, order) => sum + order.chargePence, 0);
  const cost = rows.reduce((sum, order) => sum + usdCentsToGbpPence(order.providerCostUsdCents, order.fxMicros), 0);
  return { charges, cost, profit: charges - cost, count: rows.length };
}

export default async function AdminHomePage() {
  after(() => syncPendingPaypalTopUps());
  const [t, ordersT] = await Promise.all([getTranslations("admin"), getTranslations("orders")]);
  const days = lastDays(14);
  const from = since(14);
  const monthFrom = since(30);
  const [monthOrders, toReview, waitingFunds, tickets, balance, signups, customers, finished, statuses] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: monthFrom }, status: { not: "Failed" } },
      select: { createdAt: true, chargePence: true, providerCostUsdCents: true, fxMicros: true },
    }),
    prisma.topUp.count({ where: { status: "pending", method: { provider: { not: "paypal" } } } }),
    prisma.topUp.count({ where: { status: "pending", method: { provider: "paypal" } } }),
    prisma.ticket.count({ where: { status: "open" } }),
    providerBalance().catch(() => null),
    prisma.user.findMany({ where: { createdAt: { gte: from }, role: "customer" }, select: { createdAt: true } }),
    prisma.user.count({ where: { role: "customer" } }),
    prisma.order.findMany({
      where: { completedAt: { not: null } },
      select: { createdAt: true, completedAt: true, service: { select: { providerName: true, nameOverride: true } } },
      orderBy: { completedAt: "desc" },
      take: 1000,
    }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const today = windowStats(monthOrders, since(1));
  const week = windowStats(monthOrders, since(7));
  const month = windowStats(monthOrders, monthFrom);
  const recentOrders = monthOrders.filter((order) => order.createdAt >= from);

  const activeOrders = recentOrders;
  const chargeBars = days.map((day) => ({
    label: day.label,
    value: activeOrders.filter((order) => dayKey(order.createdAt) === day.key).reduce((sum, order) => sum + order.chargePence, 0),
  }));
  const profitBars = days.map((day) => ({
    label: day.label,
    value: activeOrders
      .filter((order) => dayKey(order.createdAt) === day.key)
      .reduce((sum, order) => sum + order.chargePence - usdCentsToGbpPence(order.providerCostUsdCents, order.fxMicros), 0),
  }));
  const periodCharges = chargeBars.reduce((sum, row) => sum + row.value, 0);
  const periodProfit = profitBars.reduce((sum, row) => sum + row.value, 0);
  const periodOrders = activeOrders.length;
  const durations = finished.flatMap((order) => (order.completedAt ? [order.completedAt.getTime() - order.createdAt.getTime()] : []));
  const average = durations.length === 0 ? null : durations.reduce((sum, value) => sum + value, 0) / durations.length;
  const byService = new Map<string, { name: string; total: number; count: number }>();
  for (const order of finished) {
    if (!order.completedAt) continue;
    const name = catalogueCopy(order.service.nameOverride || order.service.providerName).name;
    const current = byService.get(name) ?? { name, total: 0, count: 0 };
    current.total += order.completedAt.getTime() - order.createdAt.getTime();
    current.count += 1;
    byService.set(name, current);
  }
  const serviceTimes = [...byService.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  const statusTotal = Math.max(1, statuses.reduce((sum, row) => sum + row._count._all, 0));
  const windows = [
    [t("today"), today],
    [t("week"), week],
    [t("month"), month],
  ] as const;
  const metrics = [
    { label: t("charges"), value: formatPence(periodCharges) },
    { label: t("profit"), value: formatPence(periodProfit) },
    { label: "Orders", value: String(periodOrders) },
    { label: "New customers", value: String(signups.length) },
  ] as const;
  const attention = [
    { label: "Payment to review", value: toReview, href: "/admin/payments", action: "Review" },
    { label: "Waiting for funds", value: waitingFunds, href: "/admin/payments", action: "View" },
    { label: t("openTickets"), value: tickets, href: "/admin/tickets", action: "Support" },
  ] as const;

  return (
    <section>
      <PageHeader title="Dashboard" actions={<span className="text-sm text-ink-muted">Last 14 days</span>} />

      <div className="mt-8">
        <h2 className="h3">Needs attention</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {attention.map((item) => (
            <article key={item.label} className="rounded-[16px] border border-line bg-surface p-5">
              <p className="caption text-ink-muted">{item.label}</p>
              <p className="stat mt-2">{item.value}</p>
              <Link href={item.href} className="mt-3 inline-block text-sm text-accent-text hover:underline">
                {item.action}
              </Link>
            </article>
          ))}
        </div>
      </div>

      <article className="mt-6 rounded-[16px] border border-line bg-surface p-5">
        <div className="grid gap-6 md:grid-cols-3 md:divide-x md:divide-line">
          <div className="md:pr-6">
            <p className="caption text-ink-muted">{t("providerBalance")}</p>
            <p className="stat mt-2">{balance ? formatProviderAmount(balance.balance, balance.currency) : t("providerUnavailable")}</p>
          </div>
          <div className="md:px-6">
            <p className="caption text-ink-muted">Customers</p>
            <p className="stat mt-2">{customers}</p>
            <p className="mt-2 text-sm text-ink-muted">{signups.length} joined in 14 days</p>
          </div>
          <div className="md:pl-6">
            <p className="caption text-ink-muted">Average fulfilment</p>
            <p className="stat mt-2">{average == null ? "No data" : formatDuration(average)}</p>
            <p className="mt-2 text-sm text-ink-muted">{durations.length} finished</p>
          </div>
        </div>
      </article>

      <article className="mt-6 rounded-[16px] border border-line bg-surface p-5">
        <h2 className="h3">Performance</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-[16px] border border-line bg-bg px-4 py-3">
              <p className="caption text-ink-muted">{metric.label}</p>
              <p className="figure mt-1 text-lg">{metric.value}</p>
            </div>
          ))}
        </div>
        <div className="mt-6">
          <p className="caption text-ink-muted">Charges over 14 days</p>
          <div className="mt-3">
            <Bars framed={false} rows={chargeBars} format={formatPence} />
          </div>
        </div>
      </article>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <h2 className="h3">Order status</h2>
          {statuses.length === 0 ? (
            <p className="mt-4 text-ink-muted">No orders yet.</p>
          ) : (
            <>
              <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-surface-raised">
                {statuses.map((row) => (
                  <span
                    key={row.status}
                    className="h-full bg-accent first:rounded-l-full last:rounded-r-full odd:opacity-100 even:opacity-60"
                    style={{ width: `${(row._count._all / statusTotal) * 100}%` }}
                    title={`${statusLabel(row.status, ordersT)} ${row._count._all}`}
                  />
                ))}
              </div>
              <div className="mt-4 grid gap-3">
                {statuses.map((row) => {
                  const share = Math.round((row._count._all / statusTotal) * 100);
                  return (
                    <div key={row.status} className="flex items-baseline justify-between gap-3 text-sm">
                      <span>{statusLabel(row.status, ordersT)}</span>
                      <span className="figure shrink-0 text-ink-muted">
                        {row._count._all} · {share}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </article>

        <article className="rounded-[16px] border border-line bg-surface p-5">
          <h2 className="h3">Fulfilment by service</h2>
          {serviceTimes.length === 0 ? (
            <p className="mt-4 text-ink-muted">No finished orders yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-ink-muted">
                  <tr>
                    <th className="pb-2 font-medium">Service</th>
                    <th className="pb-2 text-right font-medium">Orders</th>
                    <th className="pb-2 text-right font-medium">Average time</th>
                  </tr>
                </thead>
                <tbody>
                  {serviceTimes.map((row) => (
                    <tr key={row.name} className="border-b border-line last:border-0">
                      <td className="max-w-[14rem] truncate py-2.5 pr-3">{row.name}</td>
                      <td className="figure py-2.5 text-right">{row.count}</td>
                      <td className="figure py-2.5 text-right text-ink-muted">{formatDuration(row.total / row.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </div>

      <article className="mt-6 rounded-[16px] border border-line bg-surface p-5">
        <h2 className="h3">Profit by period</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th className="pb-2 font-medium">Period</th>
                <th className="pb-2 text-right font-medium">Orders</th>
                <th className="pb-2 text-right font-medium">{t("charges")}</th>
                <th className="pb-2 text-right font-medium">{t("cost")}</th>
                <th className="pb-2 text-right font-medium">{t("profit")}</th>
              </tr>
            </thead>
            <tbody>
              {windows.map(([label, stats]) => (
                <tr key={label} className="border-b border-line last:border-0">
                  <td className="py-2.5 pr-3 font-medium">{label}</td>
                  <td className="figure py-2.5 text-right">{stats.count}</td>
                  <td className="figure py-2.5 text-right">{formatPence(stats.charges)}</td>
                  <td className="figure py-2.5 text-right text-ink-muted">{formatPence(stats.cost)}</td>
                  <td className="figure py-2.5 text-right">{formatPence(stats.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
