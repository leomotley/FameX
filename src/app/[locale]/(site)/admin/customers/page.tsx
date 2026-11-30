import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CustomersFilterChips, CustomersFilters } from "@/components/admin/customers-filters";
import { CustomersTable } from "@/components/admin/customers-table";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { ListControls } from "@/components/admin/list-controls";
import { AdminPagination } from "@/components/admin/pagination";
import { PageHeader } from "@/components/admin/page-header";
import { listHref, listState } from "@/lib/admin-list";
import { customerFilterWhere } from "@/lib/customer-filters";
import { formatLastSeen, formatPence, formatShortDate } from "@/lib/format";
import { headlineRole, levelFor } from "@/lib/loyalty-levels";
import { loyaltyPenceForUsers } from "@/lib/loyalty";
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";

const sortOptions = [
  { value: "lastSeenAt", dir: "desc" as const, label: "Last active, newest" },
  { value: "lastSeenAt", dir: "asc" as const, label: "Last active, oldest" },
  { value: "loginDays", dir: "desc" as const, label: "Most active days" },
  { value: "createdAt", dir: "desc" as const, label: "Joined, newest" },
  { value: "createdAt", dir: "asc" as const, label: "Joined, oldest" },
  { value: "name", dir: "asc" as const, label: "Name, A to Z" },
  { value: "name", dir: "desc" as const, label: "Name, Z to A" },
  { value: "balancePence", dir: "desc" as const, label: "Balance, high to low" },
  { value: "balancePence", dir: "asc" as const, label: "Balance, low to high" },
  { value: "orders", dir: "desc" as const, label: "Orders, high to low" },
  { value: "orders", dir: "asc" as const, label: "Orders, low to high" },
  { value: "email", dir: "asc" as const, label: "Email, A to Z" },
  { value: "emailVerified", dir: "desc" as const, label: "Verified first" },
  { value: "twoFactorEnabled", dir: "desc" as const, label: "2FA on first" },
  { value: "discordName", dir: "asc" as const, label: "Discord, A to Z" },
  { value: "loyaltyPence", dir: "desc" as const, label: "Topped up, high to low" },
  { value: "loyaltyPence", dir: "asc" as const, label: "Topped up, low to high" },
];

const people: Prisma.UserWhereInput = {
  OR: [
    { role: { in: ["customer", "helper", "reseller", "admin", "owner"] } },
    { role: { contains: "helper" } },
    { role: { contains: "reseller" } },
    { role: { contains: "admin" } },
  ],
};

function tabWhere(tab: string): Prisma.UserWhereInput {
  if (tab === "unverified") return { ...people, emailVerified: false };
  if (tab === "balance") return { ...people, balancePence: { gt: 0 } };
  if (tab === "2fa") return { ...people, twoFactorEnabled: true };
  if (tab === "suspended") return { ...people, OR: [{ banned: true }, { disabled: true }] };
  return people;
}

function orderByFor(sort: string, dir: "asc" | "desc"): Prisma.UserOrderByWithRelationInput | Prisma.UserOrderByWithRelationInput[] {
  if (sort === "orders") return { orders: { _count: dir } };
  if (sort === "loginDays") return [{ loginDays: { _count: dir } }, { lastSeenAt: "desc" }];
  return { [sort]: dir };
}

async function activityPage(ids: string[], dir: "asc" | "desc", skip: number, take: number) {
  if (ids.length === 0) return [];
  const direction = dir === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;
  const rows = await prisma.$queryRaw<Array<{ id: string; activity: Date }>>`
    SELECT u.id,
      COALESCE(
        u."lastSeenAt",
        (SELECT MAX(o."createdAt") FROM "Order" o WHERE o."userId" = u.id),
        u."createdAt"
      ) AS activity
    FROM "User" u
    WHERE u.id IN (${Prisma.join(ids)})
    ORDER BY activity ${direction}, u.id ASC
    LIMIT ${take} OFFSET ${skip}
  `;
  return rows.map((row) => ({ id: row.id, activity: new Date(row.activity) }));
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string; size?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const state = listState(params, "lastSeenAt");
  const sort = sortOptions.some((item) => item.value === state.sort) ? state.sort : "lastSeenAt";
  const tab = ["", "active", "unverified", "balance", "2fa", "suspended"].includes(state.tab) ? state.tab : "";
  const advanced = state.filter.includes(":");
  const listStateValue = { ...state, sort, tab };
  const path = "/admin/customers";

  const searchWhere: Prisma.UserWhereInput = state.q
    ? { OR: [{ email: { contains: state.q } }, { name: { contains: state.q } }, { signupIp: { contains: state.q } }, { discordName: { contains: state.q } }] }
    : {};
  const activeWhere: Prisma.UserWhereInput = tab === "active" ? { ...people, lastSeenAt: { not: null } } : tabWhere(tab);
  const where: Prisma.UserWhereInput = {
    AND: [activeWhere, searchWhere, advanced ? customerFilterWhere(state.filter) : {}],
  };

  const totalPromise = prisma.user.count({ where });
  const countsPromise = Promise.all([
    prisma.user.count({ where: tabWhere("") }),
    prisma.user.count({ where: { ...people, lastSeenAt: { not: null } } }),
    prisma.user.count({ where: tabWhere("unverified") }),
    prisma.user.count({ where: tabWhere("balance") }),
    prisma.user.count({ where: tabWhere("2fa") }),
    prisma.user.count({ where: tabWhere("suspended") }),
  ]);
  const copyPromise = getTranslations("admin");

  const activity = new Map<string, Date>();
  let users;
  if (sort === "lastSeenAt") {
    const matched = await prisma.user.findMany({ where, select: { id: true } });
    const ranked = await activityPage(
      matched.map((user) => user.id),
      state.dir,
      (state.page - 1) * state.size,
      state.size,
    );
    for (const row of ranked) activity.set(row.id, row.activity);
    const found = ranked.length
      ? await prisma.user.findMany({
          where: { id: { in: ranked.map((row) => row.id) } },
          include: { _count: { select: { orders: true, loginDays: true } } },
        })
      : [];
    const order = new Map(ranked.map((row, index) => [row.id, index]));
    users = found.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  } else {
    users = await prisma.user.findMany({
      where,
      orderBy: orderByFor(sort, state.dir),
      skip: (state.page - 1) * state.size,
      take: state.size,
      include: { _count: { select: { orders: true, loginDays: true } } },
    });
  }

  const unseen = users.filter((user) => !user.lastSeenAt && !activity.has(user.id)).map((user) => user.id);
  if (unseen.length > 0) {
    const latest = await prisma.order.groupBy({
      by: ["userId"],
      where: { userId: { in: unseen } },
      _max: { createdAt: true },
    });
    for (const row of latest) {
      if (row._max.createdAt) activity.set(row.userId, row._max.createdAt);
    }
  }

  const [total, counts, t] = await Promise.all([totalPromise, countsPromise, copyPromise]);
  const toppedUp = await loyaltyPenceForUsers(users.map((user) => user.id));

  const exportQuery = new URLSearchParams({ kind: "customers" });
  if (state.q) exportQuery.set("q", state.q);
  if (advanced) exportQuery.set("filter", state.filter);
  else if (tab === "unverified") exportQuery.set("filter", "unverified");
  else if (tab === "2fa") exportQuery.set("filter", "2fa");

  return (
    <section>
      <PageHeader
        title={t("customers")}
        count={counts[0]}
        actions={
          <a className="fx-btn fx-btn-outline fx-btn-sm" href={`/api/admin/export?${exportQuery.toString()}`}>
            <Download size={16} strokeWidth={1.5} />
            Export
          </a>
        }
      />
      <FilterTabs
        current={tab}
        items={[
          { value: "", label: "All", count: counts[0], href: listHref(path, listStateValue, { tab: "", page: 1 }) },
          { value: "active", label: "Seen on site", count: counts[1], href: listHref(path, listStateValue, { tab: "active", page: 1, sort: "lastSeenAt", dir: "desc" }) },
          { value: "unverified", label: "Unverified", count: counts[2], href: listHref(path, listStateValue, { tab: "unverified", page: 1 }) },
          { value: "balance", label: "Has balance", count: counts[3], href: listHref(path, listStateValue, { tab: "balance", page: 1 }) },
          { value: "2fa", label: "2FA on", count: counts[4], href: listHref(path, listStateValue, { tab: "2fa", page: 1 }) },
          { value: "suspended", label: "Suspended", count: counts[5], href: listHref(path, listStateValue, { tab: "suspended", page: 1 }) },
        ]}
      />
      <ListControls path={path} state={listStateValue} sortOptions={sortOptions} searchLabel="Search name, email or IP" extras={<CustomersFilters path={path} state={listStateValue} />}>
        <CustomersFilterChips path={path} state={listStateValue} />
      </ListControls>
      <CustomersTable
        path={path}
        state={listStateValue}
        rows={users.map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          balance: formatPence(user.balancePence),
          orders: user._count.orders,
          joined: formatShortDate(user.createdAt),
          lastActive: formatLastSeen(user.lastSeenAt ?? activity.get(user.id) ?? user.createdAt),
          activeDays: user._count.loginDays,
          emailVerified: Boolean(user.emailVerified),
          twoFactorEnabled: Boolean(user.twoFactorEnabled),
          discord: user.discordName || user.discordId,
          banned: user.banned,
          disabled: user.disabled,
          role: user.role,
          ...(() => {
            const mark = headlineRole({
              siteRole: user.role,
              discordRoles: user.discordRoles,
              loyaltyName: levelFor(toppedUp.get(user.id) ?? user.loyaltyPence).name,
              boosting: user.discordBoosting,
            });
            return { levelName: mark.name, levelColor: mark.color, levelColorLight: mark.colorLight, levelColorTextLight: mark.colorTextLight, levelIcon: mark.icon, levelIconLight: mark.iconLight };
          })(),
          toppedUp: formatPence(toppedUp.get(user.id) ?? user.loyaltyPence),
        }))}
      />
      <AdminPagination path={path} state={listStateValue} total={total} />
    </section>
  );
}
