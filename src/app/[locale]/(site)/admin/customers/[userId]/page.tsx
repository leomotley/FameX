import type { ReactNode } from "react";
import Link from "next/link";
import { Ban, LogOut, Package, PackageX, RotateCcw, ShieldCheck, Undo2 } from "lucide-react";
import { notFound } from "next/navigation";
import { ImpersonateDialog } from "@/components/impersonate-dialog";
import { IconButton } from "@/components/icon-button";
import { customerOrderAction, removeRewardClaimAction, revokeSessionAction, setRewardDayAction, setUserAccessAction, updateCustomerAction } from "@/lib/actions/admin";
import { BalanceAdjust } from "@/components/admin/balance-adjust";
import { RefundButton } from "@/components/admin/refund-button";
import { avatarFor } from "@/lib/avatars";
import { SectionPager } from "@/components/admin/section-pager";
import { LedgerList } from "@/components/ledger-list";
import { PAGE_SIZE } from "@/lib/admin-list";
import { catalogueCopy } from "@/lib/catalogue-name";
import { bpsToPercent, formatDateTime, formatPence } from "@/lib/format";
import { ledgerViews } from "@/lib/ledger-copy";
import { prisma } from "@/lib/db";
import { placeFromIp } from "@/lib/session-log";
import { statusLabel } from "@/lib/status";
import { getTranslations } from "next-intl/server";

const closed = new Set(["Completed", "Partial", "Cancelled", "Refunded", "Failed"]);

async function ledgerWhere(userId: string, query: string) {
  if (!query) return { userId };
  const or: { note?: { contains: string }; reason?: { contains: string }; amountPence?: number; refId?: { in: string[] } }[] = [
    { note: { contains: query } },
    { reason: { contains: query } },
  ];
  const plain = query.replace(/£/g, "").replace(/,/g, "");
  if (/^\d+(\.\d{1,2})?$/.test(plain)) {
    const pounds = Number(plain);
    const pence = Math.round(pounds * 100);
    if (Number.isSafeInteger(pence) && pence > 0) or.push({ amountPence: pence }, { amountPence: -pence });
  }
  const orderNumber = Number(query.replace(/#/g, ""));
  if (Number.isInteger(orderNumber) && orderNumber > 0) {
    const orders = await prisma.order.findMany({ where: { userId, number: orderNumber }, select: { id: true } });
    if (orders.length > 0) or.push({ refId: { in: orders.map((order) => order.id) } });
  }
  return { userId, OR: or };
}

function pageOf(value?: string) {
  const page = Number(value ?? 1);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function sectionHref(userId: string, current: Record<string, string | undefined>, key: string, page: number) {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(current)) {
    if (value && name !== key) search.set(name, value);
  }
  if (page > 1) search.set(key, String(page));
  const query = search.toString();
  return query ? `/admin/customers/${userId}?${query}` : `/admin/customers/${userId}`;
}

export default async function CustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ lp?: string; lq?: string; op?: string; sp?: string; rp?: string }>;
}) {
  const { userId } = await params;
  const query = await searchParams;
  const ledgerQuery = query.lq?.trim() ?? "";
  const ledgerPage = pageOf(query.lp);
  const ledgerFilter = await ledgerWhere(userId, ledgerQuery);
  const orderPage = pageOf(query.op);
  const sessionPage = pageOf(query.sp);
  const rewardPage = pageOf(query.rp);
  const [user, ordersT, ledger, ledgerTotal, orders, orderTotal, sessions, sessionTotal, rewards, rewardTotal, twoFactorRows, credential] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    getTranslations("orders"),
    prisma.ledgerEntry.findMany({ where: ledgerFilter, orderBy: { createdAt: "desc" }, skip: (ledgerPage - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.ledgerEntry.count({ where: ledgerFilter }),
    prisma.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, skip: (orderPage - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { service: true } }),
    prisma.order.count({ where: { userId } }),
    prisma.session.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, skip: (sessionPage - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.session.count({ where: { userId } }),
    prisma.rewardClaim.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, skip: (rewardPage - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.rewardClaim.count({ where: { userId } }),
    prisma.twoFactor.findMany({ where: { userId }, orderBy: { id: "asc" } }),
    prisma.account.findFirst({ where: { userId, providerId: "credential" }, select: { id: true, createdAt: true, updatedAt: true, password: true } }),
  ]);
  if (!user) notFound();
  const signupPlace = await placeFromIp(user.signupIp || "");
  const latestSession = sessions[0];
  const twoFactorOn = Boolean(user.twoFactorEnabled);
  const twoFactorLocked = twoFactorRows.some((row) => row.lockedUntil && row.lockedUntil > new Date());
  const passwordKind = credential?.password?.startsWith("$argon2")
    ? "Legacy Argon2"
    : credential?.password
      ? "Modern"
      : "None";
  const meta = [
    ["Role", user.role],
    ["Signed up", formatDateTime(user.createdAt)],
    ["Sign-up IP", user.signupIp || "Not recorded"],
    ["Sign-up place", signupPlace.label || (user.signupIp ? "Unknown" : "Not recorded")],
    ["Country", signupPlace.country || (user.signupIp ? "Unknown" : "Not recorded")],
    ["Email verified", user.emailVerified ? "Yes" : "No"],
    ["Two-factor", twoFactorOn ? (twoFactorLocked ? "On · locked" : "On") : "Off"],
    ["Authenticator keys", String(twoFactorRows.length)],
    ["Password", passwordKind],
    ["Discord", user.discordName || user.discordId || "Not connected"],
    ["Referral code", user.referralCode],
    ["Discount", `${bpsToPercent(user.discountBps)}%`],
    ["Sign-in", user.banned ? "Blocked" : "Allowed"],
    ["Orders", user.disabled ? "Off" : "Allowed"],
    ["Latest session", latestSession ? formatDateTime(latestSession.createdAt) : "None"],
    ["Latest location", latestSession?.location || latestSession?.ipAddress || "None"],
    ["Updated", formatDateTime(user.updatedAt)],
  ] as const;
  const ledgerRows = await ledgerViews(ledger, "admin");
  const back = `/admin/customers/${user.id}`;
  return (
    <section>
      <Link href="/admin/customers" className="text-sm text-ink-muted">
        Customers
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <img src={user.image || avatarFor(user.id)} alt="" className="size-12 rounded-lg" />
          <div>
          <h1 className="h1">{user.name}</h1>
          <p className="mt-2 text-ink-muted">{user.email}</p>
          <p className="stat mt-4">{formatPence(user.balancePence)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <AccessButton userId={user.id} field="banned" on={user.banned} onLabel="Allow sign-in" offLabel="Block sign-in" onIcon={<ShieldCheck size={16} strokeWidth={1.5} />} offIcon={<Ban size={16} strokeWidth={1.5} />} />
          <AccessButton userId={user.id} field="disabled" on={user.disabled} onLabel="Allow orders" offLabel="Turn orders off" onIcon={<Package size={16} strokeWidth={1.5} />} offIcon={<PackageX size={16} strokeWidth={1.5} />} />
          <ImpersonateDialog userId={user.id} name={user.name} label="View as user" confirm="View account" cancel="Cancel" returnTo={back} />
        </div>
      </div>
      <h2 className="h2 mt-10">Account</h2>
      <dl className="mt-4 grid gap-3">
        {meta.map(([label, value]) => (
          <div key={label} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="break-all">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 grid items-start gap-4 lg:grid-cols-2">
      <form action={updateCustomerAction} className="grid gap-3 rounded-[16px] border border-line bg-surface p-4">
        <input type="hidden" name="userId" value={user.id} />
        <h2 className="h3">Discount</h2>
        <div className="flex items-end gap-2">
          <label className="fx-field">
            <span className="fx-label">Percent</span>
            <input className="fx-input w-28" name="discount" defaultValue={bpsToPercent(user.discountBps)} />
          </label>
          <button className="fx-btn fx-btn-outline">Save</button>
        </div>
      </form>
      <BalanceAdjust userId={user.id} />
      </div>
      <h2 className="h2 mt-12">Rewards</h2>
      <form action={setRewardDayAction} className="mt-4 flex items-end gap-2">
        <input type="hidden" name="userId" value={user.id} />
        <label className="fx-field">
          <span className="fx-label">Next claim day</span>
          <input className="fx-input w-28" name="day" type="number" min={1} max={7} defaultValue={1} required />
        </label>
        <button className="fx-btn fx-btn-outline">Save</button>
      </form>
      <p className="mt-2 text-sm text-ink-muted">The amounts for each day are set in Admin settings, under Rewards.</p>
      <div className="mt-4 flex justify-end">
        <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?user=${user.id}&kind=rewards`}>
          Export
        </a>
      </div>
      {rewards.length === 0 ? <p className="mt-3 text-ink-muted">No claims yet.</p> : null}
      <div className="mt-3 grid gap-2">
        {rewards.map((claim) => (
          <article key={claim.id} className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-surface px-4 py-3">
            <div>
              <p>{claim.day === "welcome" ? "Welcome credit" : `Day ${claim.streak}`}</p>
              <p className="mt-1 text-sm text-ink-muted">
                {claim.day === "welcome" ? "Added when the account was created" : claim.day} · {formatPence(claim.amountPence)} · {formatDateTime(claim.createdAt)}
              </p>
            </div>
            <form action={removeRewardClaimAction}>
              <input type="hidden" name="id" value={claim.id} />
              <IconButton label="Remove claim">
                <Undo2 size={16} strokeWidth={1.5} />
              </IconButton>
            </form>
          </article>
        ))}
      </div>
      <SectionPager page={rewardPage} total={rewardTotal} prev={rewardPage > 1 ? sectionHref(user.id, query, "rp", rewardPage - 1) : undefined} next={rewardPage * PAGE_SIZE < rewardTotal ? sectionHref(user.id, query, "rp", rewardPage + 1) : undefined} />
      <div className="mt-12 flex items-end justify-between gap-3">
        <h2 className="h2">Ledger</h2>
        <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?user=${user.id}&kind=ledger`}>
          Export
        </a>
      </div>
      <form action={`/admin/customers/${user.id}`} className="mt-4 flex gap-2">
        {Object.entries(query)
          .filter(([name, value]) => value && name !== "lq" && name !== "lp")
          .map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
        <input className="fx-input" name="lq" defaultValue={ledgerQuery} placeholder="Search the ledger" aria-label="Search the ledger" />
        <button className="fx-btn fx-btn-outline shrink-0">Search</button>
      </form>
      <LedgerList entries={ledgerRows} empty={ledgerQuery ? "Nothing in the ledger matches that search." : "No balance activity yet."} />
      <SectionPager page={ledgerPage} total={ledgerTotal} prev={ledgerPage > 1 ? sectionHref(user.id, query, "lp", ledgerPage - 1) : undefined} next={ledgerPage * PAGE_SIZE < ledgerTotal ? sectionHref(user.id, query, "lp", ledgerPage + 1) : undefined} />
      <div className="mt-12 flex items-end justify-between gap-3">
        <h2 className="h2">Sessions</h2>
        <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?user=${user.id}&kind=sessions`}>
          Export
        </a>
      </div>
      {sessions.length === 0 ? <p className="mt-3 text-ink-muted">No active sessions.</p> : null}
      <div className="mt-4 grid gap-2">
        {sessions.map((session) => (
          <article key={session.id} className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-surface px-4 py-3">
            <div className="min-w-0">
              <p>{session.device || "Unknown device"}</p>
              <p className="mt-1 text-sm text-ink-muted">
                {[session.location, session.ipAddress].filter(Boolean).join(" · ") || "Location unavailable"} · {formatDateTime(session.createdAt)}
              </p>
            </div>
            <form action={revokeSessionAction}>
              <input type="hidden" name="id" value={session.id} />
              <IconButton label="Revoke session">
                <LogOut size={16} strokeWidth={1.5} />
              </IconButton>
            </form>
          </article>
        ))}
      </div>
      <SectionPager page={sessionPage} total={sessionTotal} prev={sessionPage > 1 ? sectionHref(user.id, query, "sp", sessionPage - 1) : undefined} next={sessionPage * PAGE_SIZE < sessionTotal ? sectionHref(user.id, query, "sp", sessionPage + 1) : undefined} />
      <div className="mt-12 flex items-end justify-between gap-3">
        <h2 className="h2">Orders</h2>
        <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?user=${user.id}&kind=orders`}>
          Export
        </a>
      </div>
      {orders.length === 0 ? <p className="mt-3 text-ink-muted">No orders yet.</p> : null}
      <div className="mt-4 grid gap-2">
        {orders.map((order) => {
          const canRefund = order.status !== "Refunded" && order.status !== "Failed";
          const canRefill = Boolean(order.providerOrderId && order.service.refill && (order.status === "Completed" || order.status === "Partial"));
          const canCancel = !closed.has(order.status) && (order.status === "Queued" || order.status === "Sending" || Boolean(order.providerOrderId && order.service.cancel));
          return (
            <article key={order.id} className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-surface px-4 py-3">
              <div className="min-w-0">
                <p className="truncate">
                  <Link href={`/admin/orders/${order.id}`} className="text-ink">
                    {catalogueCopy(order.service.nameOverride || order.service.providerName).name}{" "}
                    <span className="figure text-ink-muted">#{order.service.providerServiceId}</span>
                  </Link>
                </p>
                <p className="mt-1 truncate text-sm text-ink-muted">
                  {order.number} · {statusLabel(order.status, ordersT)} · {formatDateTime(order.createdAt)}
                </p>
                <p className="mt-1 truncate text-sm text-ink-muted">{order.link}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="figure">{formatPence(order.chargePence)}</span>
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
            </article>
          );
        })}
      </div>
      <SectionPager page={orderPage} total={orderTotal} prev={orderPage > 1 ? sectionHref(user.id, query, "op", orderPage - 1) : undefined} next={orderPage * PAGE_SIZE < orderTotal ? sectionHref(user.id, query, "op", orderPage + 1) : undefined} />
    </section>
  );
}

function AccessButton({
  userId,
  field,
  on,
  onLabel,
  offLabel,
  onIcon,
  offIcon,
}: {
  userId: string;
  field: string;
  on: boolean;
  onLabel: string;
  offLabel: string;
  onIcon: ReactNode;
  offIcon: ReactNode;
}) {
  return (
    <form action={setUserAccessAction}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={on ? "0" : "1"} />
      <IconButton label={on ? onLabel : offLabel}>{on ? onIcon : offIcon}</IconButton>
    </form>
  );
}
