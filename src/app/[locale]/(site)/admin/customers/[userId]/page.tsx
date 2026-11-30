import type { ReactNode } from "react";
import Link from "next/link";
import { Ban, ChevronLeft, Package, PackageX, RotateCcw, Undo2 } from "lucide-react";
import { notFound } from "next/navigation";
import { ImpersonateDialog } from "@/components/impersonate-dialog";
import { IconButton } from "@/components/icon-button";
import { customerOrderAction, removeRewardClaimAction, revokeSessionAction, setRewardDayAction, setUserAccessAction, updateCustomerAction } from "@/lib/actions/admin";
import { BalanceAdjust } from "@/components/admin/balance-adjust";
import { DiscordRoleList } from "@/components/discord-role-list";
import { LoyaltyCard } from "@/components/loyalty";
import { syncDiscordRolesForUser } from "@/lib/discord-roles";
import { ConfirmSuspendButton } from "@/components/admin/confirm-access";
import { PasswordResetTools } from "@/components/admin/password-reset";
import { RoleAssign } from "@/components/admin/role-assign";
import { CopyValue } from "@/components/admin/copy-value";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { RefundButton } from "@/components/admin/refund-button";
import { SectionPager } from "@/components/admin/section-pager";
import { StatStrip } from "@/components/admin/stat-strip";
import { StatusPill } from "@/components/admin/status-pill";
import { avatarFor } from "@/lib/avatars";
import { FxImg } from "@/components/fx-img";
import { PAGE_SIZE } from "@/lib/admin-list";
import { catalogueCopy } from "@/lib/catalogue-name";
import { bpsToPercent, formatDateTime, formatLastSeen, formatPence, formatShortDate } from "@/lib/format";
import { ledgerViews } from "@/lib/ledger-copy";
import { loyaltyFor } from "@/lib/loyalty";
import { prisma } from "@/lib/db";
import { ROLE_MARKS } from "@/lib/loyalty-levels";
import { canImpersonateRole, canStaffManageTarget, hasRole, parseRoles, roleLabel } from "@/lib/roles";
import { getRealUser } from "@/lib/session";
import { ThemeIcon } from "@/components/theme-icon";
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

function sectionHref(userId: string, current: Record<string, string | undefined>, key: string, page: number, tab: string) {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(current)) {
    if (value && name !== key && name !== "tab") search.set(name, value);
  }
  if (tab && tab !== "overview") search.set("tab", tab);
  if (page > 1) search.set(key, String(page));
  const query = search.toString();
  return query ? `/admin/customers/${userId}?${query}` : `/admin/customers/${userId}`;
}

function tabHref(userId: string, tab: string) {
  return tab === "overview" ? `/admin/customers/${userId}` : `/admin/customers/${userId}?tab=${tab}`;
}

export default async function CustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ tab?: string; lp?: string; lq?: string; op?: string; sp?: string; rp?: string; tp?: string }>;
}) {
  const { userId } = await params;
  const query = await searchParams;
  const tab = ["overview", "orders", "ledger", "rewards", "sessions", "tickets"].includes(query.tab ?? "") ? (query.tab ?? "overview") : "overview";
  const ledgerQuery = query.lq?.trim() ?? "";
  const ledgerPage = pageOf(query.lp);
  const ledgerFilter = await ledgerWhere(userId, ledgerQuery);
  const orderPage = pageOf(query.op);
  const sessionPage = pageOf(query.sp);
  const rewardPage = pageOf(query.rp);
  const ticketPage = pageOf(query.tp);
  const [user, ordersT, ledger, ledgerTotal, orders, orderTotal, sessions, sessionTotal, rewards, rewardTotal, tickets, ticketTotal, twoFactorRows, credential, spent, activeDays] = await Promise.all([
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
    prisma.ticket.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      skip: (ticketPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { messages: true } } },
    }),
    prisma.ticket.count({ where: { userId } }),
    prisma.twoFactor.findMany({ where: { userId }, orderBy: { id: "asc" } }),
    prisma.account.findFirst({ where: { userId, providerId: "credential" }, select: { id: true, createdAt: true, updatedAt: true, password: true } }),
    prisma.order.aggregate({ where: { userId, status: { notIn: ["Refunded", "Failed", "Cancelled", "Canceled"] } }, _sum: { chargePence: true }, _count: true }),
    prisma.loginDay.count({ where: { userId } }),
  ]);
  if (!user) notFound();
  const viewer = await getRealUser();
  const canAssignRole = Boolean(viewer) && viewer!.id !== user.id && canStaffManageTarget(viewer!.role, user.role);
  const canRestrict = Boolean(viewer) && canStaffManageTarget(viewer!.role, user.role);
  const siteRoles = parseRoles(user.role);
  const signupPlace = await placeFromIp(user.signupIp || "");
  const twoFactorOn = Boolean(user.twoFactorEnabled);
  const twoFactorLocked = twoFactorRows.some((row) => row.lockedUntil && row.lockedUntil > new Date());
  const passwordKind = credential?.password?.startsWith("$argon2") ? "Legacy Argon2" : credential?.password ? "Modern" : "None";
  const suspended = user.banned || user.disabled;
  const ledgerRows = await ledgerViews(ledger, "admin");
  const back = `/admin/customers/${user.id}`;
  const avatar = user.image || avatarFor(user.id);
  if (user.discordId) await syncDiscordRolesForUser(user.id).catch(() => undefined);
  const [loyalty, discordState] = await Promise.all([
    loyaltyFor(user.id),
    prisma.user.findUnique({ where: { id: user.id }, select: { discordBoosting: true, discordRoles: true } }),
  ]);

  return (
    <section>
      <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft size={16} strokeWidth={1.5} />
        Customers
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <FxImg src={avatar} alt="" width={56} height={56} className="size-14 rounded-[14px]" />
          <div>
            <h1 className="h1">{user.name}</h1>
            <p className="mt-1 text-ink-muted">{user.email}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {siteRoles.map((item) => {
                const mark = ROLE_MARKS.find((entry) => entry.match === (item === "customer" ? "member" : item));
                if (!mark) return <StatusPill key={item}>{roleLabel(item)}</StatusPill>;
                return (
                  <span
                    key={item}
                    className="fx-level inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium"
                    style={{
                      ["--level" as string]: mark.color,
                      ["--level-light" as string]: mark.colorLight,
                      ["--level-text-light" as string]: mark.colorTextLight,
                      color: "var(--level-text)",
                      borderColor: "color-mix(in srgb, var(--level-ink) 40%, transparent)",
                      background: "var(--level-fill)",
                    }}
                  >
                    <ThemeIcon dark={mark.icon} light={mark.iconLight} size={14} />
                    {item === "customer" ? "Customer" : mark.name}
                  </span>
                );
              })}
              <StatusPill tone={user.emailVerified ? "success" : "danger"}>{user.emailVerified ? "Verified" : "Unverified"}</StatusPill>
              <StatusPill>{twoFactorOn ? (twoFactorLocked ? "2FA locked" : "2FA on") : "2FA off"}</StatusPill>
              <StatusPill tone={suspended ? "danger" : "accent"}>{suspended ? "Suspended" : "Active"}</StatusPill>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BalanceAdjust userId={user.id} balancePence={user.balancePence} userName={user.name} userEmail={user.email} userImage={avatar} />
          {canAssignRole ? (
            <RoleAssign userId={user.id} name={user.name} role={user.role} hasTwoFactor={twoFactorOn} canMakeAdmin={hasRole(viewer?.role ?? "", "owner")} />
          ) : null}
          {canRestrict ? <ConfirmSuspendButton userId={user.id} banned={user.banned} /> : null}
          {canRestrict ? <PasswordResetTools userId={user.id} name={user.name} email={user.email} /> : null}
          {canRestrict ? (
            <form action={setUserAccessAction}>
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="field" value="disabled" />
              <input type="hidden" name="value" value={user.disabled ? "0" : "1"} />
              <IconButton label={user.disabled ? "Allow orders" : "Turn orders off"}>
                {user.disabled ? <Package size={16} strokeWidth={1.5} /> : <PackageX size={16} strokeWidth={1.5} />}
              </IconButton>
            </form>
          ) : null}
          {canImpersonateRole(user.role) ? (
            <ImpersonateDialog userId={user.id} name={user.name} label="View as user" confirm="View account" cancel="Cancel" returnTo={back} />
          ) : null}
        </div>
      </div>

      <StatStrip
        items={[
          { label: "Balance", value: formatPence(user.balancePence), mono: true },
          { label: "Orders", value: String(orderTotal) },
          { label: "Total spent", value: formatPence(spent._sum.chargePence ?? 0), mono: true },
          { label: "Last active", value: formatLastSeen(user.lastSeenAt) },
          { label: "Joined", value: formatShortDate(user.createdAt) },
        ]}
      />

      <FilterTabs
        current={tab}
        items={[
          { value: "overview", label: "Overview", href: tabHref(user.id, "overview") },
          { value: "orders", label: "Orders", count: orderTotal, href: tabHref(user.id, "orders") },
          { value: "ledger", label: "Ledger", count: ledgerTotal, href: tabHref(user.id, "ledger") },
          { value: "rewards", label: "Rewards", count: rewardTotal, href: tabHref(user.id, "rewards") },
          { value: "sessions", label: "Sessions", count: sessionTotal, href: tabHref(user.id, "sessions") },
          { value: "tickets", label: "Tickets", count: ticketTotal, href: tabHref(user.id, "tickets") },
        ]}
      />

      {tab === "overview" ? (
        <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
          <div className="grid gap-4">
            <MetaCard title="Account">
              <MetaRow
                label="Roles"
                value={
                  <span className="inline-flex flex-wrap gap-1.5">
                    {siteRoles.map((item) => {
                      const mark = ROLE_MARKS.find((entry) => entry.match === (item === "customer" ? "member" : item));
                      if (!mark) return <span key={item}>{roleLabel(item)}</span>;
                      return (
                        <span
                          key={item}
                          className="fx-level inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium"
                          style={{
                            ["--level" as string]: mark.color,
                            ["--level-light" as string]: mark.colorLight,
                            ["--level-text-light" as string]: mark.colorTextLight,
                            color: "var(--level-text)",
                            borderColor: "color-mix(in srgb, var(--level-ink) 40%, transparent)",
                            background: "var(--level-fill)",
                          }}
                        >
                          <ThemeIcon dark={mark.icon} light={mark.iconLight} size={14} />
                          {item === "customer" ? "Customer" : mark.name}
                        </span>
                      );
                    })}
                  </span>
                }
              />
              <MetaRow
                label="Email"
                value={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {user.email}
                    <StatusPill tone={user.emailVerified ? "success" : "danger"}>{user.emailVerified ? "Verified" : "Unverified"}</StatusPill>
                  </span>
                }
              />
              <MetaRow label="Two-factor" value={twoFactorOn ? (twoFactorLocked ? "On · locked" : "On") : "Off"} />
              <MetaRow label="Authenticator keys" value={String(twoFactorRows.length)} />
              <MetaRow label="Password" value={passwordKind} />
              <MetaRow label="Discord" value={user.discordName || user.discordId || "Not connected"} />
              {user.discordId ? <MetaRow label="Discord roles" value={<DiscordRoleList roles={discordState?.discordRoles ?? ""} boosting={Boolean(discordState?.discordBoosting)} />} /> : null}
              <MetaRow label="Referral code" value={<CopyValue value={user.referralCode} label="Copy referral code" />} />
            </MetaCard>
            <MetaCard title="Sign-up">
              <MetaRow label="Date" value={formatDateTime(user.createdAt)} />
              <MetaRow label="Last active" value={user.lastSeenAt ? formatDateTime(user.lastSeenAt) : "Never"} />
              <MetaRow label="Active days" value={String(activeDays)} />
              <MetaRow label="IP address" value={user.signupIp ? <CopyValue value={user.signupIp} label="Copy IP" /> : "Not recorded"} />
              <MetaRow label="Place" value={signupPlace.label || (user.signupIp ? "Unknown" : "Not recorded")} />
              <MetaRow label="Country" value={signupPlace.country || (user.signupIp ? "Unknown" : "Not recorded")} />
            </MetaCard>
          </div>
          <div className="grid gap-4">
            <LoyaltyCard loyalty={loyalty} balancePence={user.balancePence} discordLinked={Boolean(user.discordId)} />
            <form action={updateCustomerAction} className="grid gap-3 rounded-[16px] border border-line bg-surface p-4">
              <input type="hidden" name="userId" value={user.id} />
              <h2 className="h3">Discount</h2>
              <label className="fx-field">
                <span className="fx-label">Percent</span>
                <input className="fx-input" name="discount" defaultValue={bpsToPercent(user.discountBps)} placeholder="% 0" />
              </label>
              <button className="fx-btn fx-btn-outline">Save</button>
            </form>
            <form action={setRewardDayAction} className="grid gap-3 rounded-[16px] border border-line bg-surface p-4">
              <input type="hidden" name="userId" value={user.id} />
              <h2 className="h3">Rewards</h2>
              <label className="fx-field">
                <span className="fx-label">Next claim day</span>
                <input className="fx-input" name="day" type="number" min={1} max={7} defaultValue={1} required />
              </label>
              <button className="fx-btn fx-btn-outline">Save</button>
              <p className="text-sm text-ink-muted">Daily amounts are set in Settings.</p>
            </form>
          </div>
        </div>
      ) : null}

      {tab === "orders" ? (
        <div className="mt-6">
          <div className="mb-4 flex justify-end">
            <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?user=${user.id}&kind=orders`}>
              Export
            </a>
          </div>
          {orders.length === 0 ? <p className="text-ink-muted">No orders yet.</p> : null}
          <div className="overflow-x-auto rounded-[16px] border border-line">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="border-b border-line bg-surface text-ink-muted">
                <tr>
                  <th className="px-3 py-3 font-medium">Number</th>
                  <th className="px-3 py-3 font-medium">Service</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium text-right">Charge</th>
                  <th className="px-3 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const canRefund = order.status !== "Refunded" && order.status !== "Failed";
                  const canRefill = Boolean(order.providerOrderId && order.service.refill && (order.status === "Completed" || order.status === "Partial"));
                  const canCancel = !closed.has(order.status) && (order.status === "Queued" || order.status === "Sending" || Boolean(order.providerOrderId && order.service.cancel));
                  return (
                    <tr key={order.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                      <td className="px-3 py-3 tabular-nums">
                        <Link href={`/admin/orders/${order.id}`} className="text-ink">
                          #{order.number}
                        </Link>
                      </td>
                      <td className="max-w-[16rem] truncate px-3 py-3">{catalogueCopy(order.service.nameOverride || order.service.providerName).name}</td>
                      <td className="px-3 py-3">{statusLabel(order.status, ordersT)}</td>
                      <td className="px-3 py-3 text-right">
                        <span className="figure">{formatPence(order.chargePence)}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatDateTime(order.createdAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-1">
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <SectionPager page={orderPage} total={orderTotal} prev={orderPage > 1 ? sectionHref(user.id, query, "op", orderPage - 1, tab) : undefined} next={orderPage * PAGE_SIZE < orderTotal ? sectionHref(user.id, query, "op", orderPage + 1, tab) : undefined} />
        </div>
      ) : null}

      {tab === "ledger" ? (
        <div className="mt-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <form action={`/admin/customers/${user.id}`} className="flex min-w-[16rem] flex-1 gap-2">
              <input type="hidden" name="tab" value="ledger" />
              <input className="fx-input" name="lq" defaultValue={ledgerQuery} placeholder="Search the ledger" aria-label="Search the ledger" />
              <button className="fx-btn fx-btn-outline shrink-0">Search</button>
            </form>
            <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?user=${user.id}&kind=ledger`}>
              Export
            </a>
          </div>
          <div className="overflow-x-auto rounded-[16px] border border-line">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-line bg-surface text-ink-muted">
                <tr>
                  <th className="px-3 py-3 font-medium">Entry</th>
                  <th className="px-3 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {ledgerRows.map((entry) => (
                  <tr key={entry.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                    <td className="px-3 py-3">
                      <p className="font-medium">{entry.title}</p>
                      {entry.detail ? <p className="mt-0.5 text-xs text-ink-muted">{entry.detail}</p> : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatDateTime(entry.createdAt)}</td>
                    <td className={`px-3 py-3 text-right figure ${entry.amountPence > 0 ? "text-accent-text" : entry.amountPence < 0 ? "text-danger" : ""}`}>
                      {entry.amountPence > 0 ? "+" : ""}
                      {formatPence(entry.amountPence)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ledgerRows.length === 0 ? <p className="mt-4 text-ink-muted">{ledgerQuery ? "Nothing in the ledger matches that search." : "No balance activity yet."}</p> : null}
          <SectionPager page={ledgerPage} total={ledgerTotal} prev={ledgerPage > 1 ? sectionHref(user.id, query, "lp", ledgerPage - 1, tab) : undefined} next={ledgerPage * PAGE_SIZE < ledgerTotal ? sectionHref(user.id, query, "lp", ledgerPage + 1, tab) : undefined} />
        </div>
      ) : null}

      {tab === "rewards" ? (
        <div className="mt-6">
          <div className="mb-4 flex justify-end">
            <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?user=${user.id}&kind=rewards`}>
              Export
            </a>
          </div>
          {rewards.length === 0 ? <p className="text-ink-muted">No claims yet.</p> : null}
          <div className="overflow-x-auto rounded-[16px] border border-line">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-line bg-surface text-ink-muted">
                <tr>
                  <th className="px-3 py-3 font-medium">Claim</th>
                  <th className="px-3 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium text-right">Amount</th>
                  <th className="px-3 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rewards.map((claim) => (
                  <tr key={claim.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                    <td className="px-3 py-3">{claim.day === "welcome" ? "Welcome credit" : `Day ${claim.streak}`}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatDateTime(claim.createdAt)}</td>
                    <td className="px-3 py-3 text-right figure text-accent-text">+{formatPence(claim.amountPence)}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end">
                        <form action={removeRewardClaimAction}>
                          <input type="hidden" name="id" value={claim.id} />
                          <IconButton label="Remove claim">
                            <Undo2 size={16} strokeWidth={1.5} />
                          </IconButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SectionPager page={rewardPage} total={rewardTotal} prev={rewardPage > 1 ? sectionHref(user.id, query, "rp", rewardPage - 1, tab) : undefined} next={rewardPage * PAGE_SIZE < rewardTotal ? sectionHref(user.id, query, "rp", rewardPage + 1, tab) : undefined} />
        </div>
      ) : null}

      {tab === "tickets" ? (
        <div className="mt-6">
          {tickets.length === 0 ? <p className="text-ink-muted">No tickets yet.</p> : null}
          {tickets.length > 0 ? (
            <div className="overflow-x-auto rounded-[16px] border border-line">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="border-b border-line bg-surface text-ink-muted">
                  <tr>
                    <th className="px-3 py-3 font-medium">Subject</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium text-right">Messages</th>
                    <th className="px-3 py-3 font-medium">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket) => (
                    <tr key={ticket.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                      <td className="px-3 py-3">
                        <Link href={`/admin/tickets/${ticket.id}`} className="font-medium text-ink">
                          {ticket.subject}
                        </Link>
                        {ticket.discordChannelId ? <p className="mt-0.5 text-xs text-ink-muted">Discord</p> : null}
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill tone={ticket.status === "open" ? "warn" : ticket.status === "answered" ? "accent" : "neutral"}>
                          {ticket.status === "answered" ? "Answered" : ticket.status === "closed" ? "Closed" : "Open"}
                        </StatusPill>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{ticket._count.messages}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatDateTime(ticket.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <SectionPager page={ticketPage} total={ticketTotal} prev={ticketPage > 1 ? sectionHref(user.id, query, "tp", ticketPage - 1, tab) : undefined} next={ticketPage * PAGE_SIZE < ticketTotal ? sectionHref(user.id, query, "tp", ticketPage + 1, tab) : undefined} />
        </div>
      ) : null}

      {tab === "sessions" ? (
        <div className="mt-6">
          <div className="mb-4 flex justify-end">
            <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?user=${user.id}&kind=sessions`}>
              Export
            </a>
          </div>
          {sessions.length === 0 ? <p className="text-ink-muted">No active sessions.</p> : null}
          <div className="overflow-x-auto rounded-[16px] border border-line">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-line bg-surface text-ink-muted">
                <tr>
                  <th className="px-3 py-3 font-medium">Device</th>
                  <th className="px-3 py-3 font-medium">Location</th>
                  <th className="px-3 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                    <td className="px-3 py-3">{session.device || "Unknown device"}</td>
                    <td className="px-3 py-3 text-ink-muted">{[session.location, session.ipAddress].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatDateTime(session.createdAt)}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end">
                        <form action={revokeSessionAction}>
                          <input type="hidden" name="id" value={session.id} />
                          <IconButton label="Revoke session">
                            <Ban size={16} strokeWidth={1.5} />
                          </IconButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SectionPager page={sessionPage} total={sessionTotal} prev={sessionPage > 1 ? sectionHref(user.id, query, "sp", sessionPage - 1, tab) : undefined} next={sessionPage * PAGE_SIZE < sessionTotal ? sectionHref(user.id, query, "sp", sessionPage + 1, tab) : undefined} />
        </div>
      ) : null}
    </section>
  );
}

function MetaCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[16px] border border-line bg-surface p-4">
      <h2 className="h3">{title}</h2>
      <dl className="mt-3 grid gap-0">{children}</dl>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-3 last:border-0 sm:grid-cols-[9rem_1fr]">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="break-all text-sm">{value}</dd>
    </div>
  );
}
