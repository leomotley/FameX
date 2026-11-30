import Link from "next/link";
import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/page-head";
import { LoyaltyCard } from "@/components/loyalty";
import { RewardCard } from "@/components/reward-card";
import { catalogueCopy } from "@/lib/catalogue-name";
import { PlatformIcon } from "@/components/platform-icon";
import { formatCompactDate, formatCount, formatPence } from "@/lib/format";
import { famexInviteUrl } from "@/lib/discord-join";
import { loyaltyFor } from "@/lib/loyalty";
import { prisma } from "@/lib/db";
import { rewardState } from "@/lib/rewards";
import { requireUser } from "@/lib/session";
import { statusLabel } from "@/lib/status";

export default async function DashboardPage() {
  const user = await requireUser();
  const month = new Date();
  month.setDate(1);
  month.setHours(0, 0, 0, 0);
  const open = ["Pending", "Queued", "Sending", "In progress", "Processing"];
  const discordLinked = Boolean(user.discordId);
  const [t, ordersT, reward, orders, inProgress, completed, spent, loyalty, inviteUrl] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("orders"),
    rewardState(user.id),
    prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5, include: { service: true } }),
    prisma.order.count({ where: { userId: user.id, status: { in: open } } }),
    prisma.order.count({ where: { userId: user.id, status: { in: ["Completed", "Partial"] } } }),
    prisma.order.aggregate({ where: { userId: user.id, createdAt: { gte: month }, status: { notIn: ["Canceled", "Cancelled", "Refunded", "Failed"] } }, _sum: { chargePence: true } }),
    loyaltyFor(user.id),
    discordLinked ? Promise.resolve("") : famexInviteUrl(),
  ]);
  const balance = user.balancePence;
  return (
    <section>
      <PageHead title={t("title")} balancePence={balance} />
      <div className="mt-6 grid min-w-0 grid-cols-1 items-stretch gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <p className="text-sm text-ink-muted">Balance</p>
          <p className="mt-2 font-display text-5xl font-bold tracking-[-0.04em]">{formatPence(balance)}</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Link href="/funds" className="fx-btn fx-btn-outline w-full">
              Add funds
            </Link>
            <Link href="/new-order" className="fx-btn fx-btn-primary w-full">
              {t("place")}
            </Link>
          </div>
        </article>
        {reward.enabled ? (
          <RewardCard
            claimed={reward.claimed}
            capped={reward.capped}
            displayDay={reward.displayDay}
            amountPence={reward.amountPence}
            tomorrowAmount={reward.tomorrowAmount}
            marks={reward.marks}
            discordLinked={discordLinked}
            inviteUrl={inviteUrl}
          />
        ) : null}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4">
        {[
          ["In progress", "In progress", String(inProgress)],
          ["Completed", "Completed", String(completed)],
          ["This month", "Spent this month", formatPence(spent._sum.chargePence ?? 0)],
        ].map(([short, label, value]) => (
          <article key={label} className="rounded-[16px] border border-line bg-surface p-3 sm:p-5">
            <p className="text-xs text-ink-muted sm:text-sm">
              <span className="sm:hidden">{short}</span>
              <span className="hidden sm:inline">{label}</span>
            </p>
            <p className="mt-2 font-display text-2xl font-bold tracking-[-0.04em] sm:mt-3 sm:text-4xl">{value}</p>
          </article>
        ))}
      </div>
      <div className="mt-4">
        <LoyaltyCard loyalty={loyalty} balancePence={balance} discordLinked={Boolean(user.discordId)} />
      </div>
      <article className="mt-6 md:mt-4 md:rounded-[16px] md:border md:border-line md:bg-surface">
        <div className="md:flex md:items-center md:justify-between md:px-5 md:py-4">
          <h2 className="text-sm font-medium">{t("recent")}</h2>
          <Link href="/orders" className="mt-1 block text-sm text-ink-muted md:mt-0">
            View all
          </Link>
        </div>
        {orders.length === 0 ? null : (
          <ul className="mt-3 divide-y divide-line md:hidden">
            {orders.map((order) => {
              const copy = catalogueCopy(order.service.nameOverride || order.service.providerName);
              const cancelled = ["Canceled", "Cancelled", "Refunded", "Failed"].includes(order.status);
              const done = order.status === "Completed" || order.status === "Partial";
              return (
                <li key={order.id} className="py-4">
                  <Link href={`/orders?order=${order.number}`} className="block">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <PlatformIcon name={copy.platform} />
                      {copy.name}
                    </span>
                    <span className="mt-1 block">
                      {cancelled ? (
                        <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-medium text-white">{statusLabel(order.status, ordersT)}</span>
                      ) : done ? (
                        <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                          <Check size={14} strokeWidth={1.5} />
                          {statusLabel(order.status, ordersT)}
                        </span>
                      ) : (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-ink">{statusLabel(order.status, ordersT)}</span>
                      )}
                    </span>
                    <span className="mt-1 block truncate text-sm text-ink-muted">{order.link.replace(/^https?:\/\//, "")}</span>
                    <span className="mt-1 block text-xs text-ink-muted">
                      #{order.number}, {formatCount(order.quantity)} {formatPence(order.chargePence)} {when(order.createdAt)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {orders.length === 0 ? null : (
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="text-ink-muted">
                <tr className="border-t border-line">
                  {["Order", "Service", "Link", "Quantity", "Charge", "Status", "Date"].map((heading) => (
                    <th key={heading} className="px-5 py-3 font-medium">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const copy = catalogueCopy(order.service.nameOverride || order.service.providerName);
                  const cancelled = ["Canceled", "Cancelled", "Refunded", "Failed"].includes(order.status);
                  const done = order.status === "Completed" || order.status === "Partial";
                  return (
                    <tr key={order.id} className="border-t border-line">
                      <td className="px-5 py-3 text-ink-muted">#{order.number}</td>
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2">
                          <PlatformIcon name={copy.platform} />
                          {copy.name}
                        </span>
                      </td>
                      <td className="max-w-40 truncate px-5 py-3 text-ink-muted">{order.link.replace(/^https?:\/\//, "")}</td>
                      <td className="px-5 py-3 tabular-nums">{formatCount(order.quantity)}</td>
                      <td className="px-5 py-3 tabular-nums">{formatPence(order.chargePence)}</td>
                      <td className="px-5 py-3">
                        {cancelled ? (
                          <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-medium text-white">{statusLabel(order.status, ordersT)}</span>
                        ) : done ? (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                            <Check size={14} strokeWidth={1.5} />
                            {statusLabel(order.status, ordersT)}
                          </span>
                        ) : (
                          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-ink">{statusLabel(order.status, ordersT)}</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-ink-muted">{when(order.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  );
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
