import { getTranslations } from "next-intl/server";
import { Bars } from "@/components/admin/bars";
import { catalogueCopy } from "@/lib/catalogue-name";
import { formatDuration, formatPence } from "@/lib/format";
import { usdCentsToGbpPence } from "@/lib/money";
import { prisma } from "@/lib/db";
import { syncPendingPaypalTopUps } from "@/lib/paypal-sync";
import { providerBalance } from "@/lib/services";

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

async function windowStats(from: Date) {
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: from }, status: { not: "Failed" } },
    select: { chargePence: true, providerCostUsdCents: true, fxMicros: true },
  });
  const charges = orders.reduce((sum, order) => sum + order.chargePence, 0);
  const cost = orders.reduce((sum, order) => sum + usdCentsToGbpPence(order.providerCostUsdCents, order.fxMicros), 0);
  return { charges, cost, profit: charges - cost, count: orders.length };
}

export default async function AdminHomePage() {
  await syncPendingPaypalTopUps();
  const t = await getTranslations("admin");
  const days = lastDays(14);
  const from = since(14);
  const [today, week, month, pending, tickets, balance, recentOrders, signups, customers, finished, statuses] = await Promise.all([
    windowStats(since(1)),
    windowStats(since(7)),
    windowStats(since(30)),
    prisma.topUp.count({ where: { status: "pending" } }),
    prisma.ticket.count({ where: { status: "open" } }),
    providerBalance().catch(() => null),
    prisma.order.findMany({
      where: { createdAt: { gte: from } },
      select: { createdAt: true, chargePence: true, status: true },
    }),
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
  const orderBars = days.map((day) => ({ label: day.label, value: recentOrders.filter((order) => dayKey(order.createdAt) === day.key).length }));
  const userBars = days.map((day) => ({ label: day.label, value: signups.filter((user) => dayKey(user.createdAt) === day.key).length }));
  const chargeBars = days.map((day) => ({
    label: day.label,
    value: recentOrders.filter((order) => dayKey(order.createdAt) === day.key && order.status !== "Failed").reduce((sum, order) => sum + order.chargePence, 0),
  }));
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
  const statusMax = Math.max(1, ...statuses.map((row) => row._count._all));
  const windows = [
    [t("today"), today],
    [t("week"), week],
    [t("month"), month],
  ] as const;
  return (
    <section>
      <h1 className="h1">{t("title")}</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <article className="rounded-[16px] border border-line bg-surface p-6">
          <p className="caption text-ink-muted">{t("providerBalance")}</p>
          <p className="stat mt-2">{balance ? formatProviderAmount(balance.balance, balance.currency) : t("providerUnavailable")}</p>
        </article>
        <article className="rounded-[16px] border border-line bg-surface p-6">
          <p className="caption text-ink-muted">Average fulfilment</p>
          <p className="stat mt-2">{average == null ? "—" : formatDuration(average)}</p>
          <p className="mt-2 text-sm text-ink-muted">{durations.length} finished orders</p>
        </article>
        <article className="rounded-[16px] border border-line bg-surface p-6">
          <p className="caption text-ink-muted">Customers</p>
          <p className="stat mt-2">{customers}</p>
          <p className="mt-2 text-sm text-ink-muted">{signups.length} joined in 14 days</p>
        </article>
        <article className="rounded-[16px] border border-line bg-surface p-6">
          <p className="caption text-ink-muted">{t("openTickets")}</p>
          <p className="stat mt-2">{tickets}</p>
          <p className="mt-2 text-sm text-ink-muted">{pending} waiting for funds</p>
        </article>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Bars title="Orders" rows={orderBars} />
        <Bars title="New customers" rows={userBars} />
        <Bars title="Charges" rows={chargeBars} format={formatPence} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <article className="rounded-[16px] border border-line p-6">
          <h2 className="h3">Order status</h2>
          <div className="mt-4 grid gap-3">
            {statuses.map((row) => (
              <div key={row.status}>
                <div className="flex justify-between text-sm">
                  <span>{row.status}</span>
                  <span className="figure">{row._count._all}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-surface-raised">
                  <div className="h-2 rounded-full bg-accent" style={{ width: `${(row._count._all / statusMax) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </article>
        <article className="rounded-[16px] border border-line p-6">
          <h2 className="h3">Fulfilment by service</h2>
          {serviceTimes.length === 0 ? <p className="mt-4 text-ink-muted">No finished orders yet.</p> : null}
          <div className="mt-4 grid gap-3">
            {serviceTimes.map((row) => (
              <div key={row.name} className="flex items-baseline justify-between gap-3">
                <span className="truncate">{row.name}</span>
                <span className="figure shrink-0 text-ink-muted">
                  {formatDuration(row.total / row.count)} · {row.count}
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>
      <div className="mt-6 grid gap-4">
        {windows.map(([label, stats]) => (
          <article key={label} className="rounded-[16px] border border-line p-6">
            <h2 className="h3">{label}</h2>
            <p className="figure mt-3 text-ink-muted">
              {stats.count} orders · {t("charges")} {formatPence(stats.charges)} · {t("cost")} {formatPence(stats.cost)} · {t("profit")} {formatPence(stats.profit)}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
