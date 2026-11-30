import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { RowActions } from "@/components/admin/row-actions";
import { Eye, Ban, Package, PackageX, ShieldCheck } from "lucide-react";
import { impersonateAction, setUserAccessAction } from "@/lib/actions/admin";
import { avatarFor } from "@/lib/avatars";
import { PAGE_SIZE, listHref, listState } from "@/lib/admin-list";
import { formatDateTime, formatPence } from "@/lib/format";
import { prisma } from "@/lib/db";

const sorts = [
  { value: "createdAt", label: "Joined" },
  { value: "name", label: "Name" },
  { value: "email", label: "Email" },
  { value: "balancePence", label: "Balance" },
  { value: "signupIp", label: "Sign-up IP" },
  { value: "emailVerified", label: "Email verified" },
  { value: "twoFactorEnabled", label: "2FA" },
  { value: "discordName", label: "Discord" },
  { value: "updatedAt", label: "Updated" },
];

function sortHref(path: string, state: ReturnType<typeof listState>, column: string) {
  const dir = state.sort === column && state.dir === "desc" ? "asc" : "desc";
  return listHref(path, { ...state, sort: column, dir, page: 1 });
}

function SortHead({
  label,
  column,
  state,
  path,
  className = "",
}: {
  label: string;
  column: string;
  state: ReturnType<typeof listState>;
  path: string;
  className?: string;
}) {
  const active = state.sort === column;
  return (
    <th className={`px-3 py-3 font-medium ${className}`}>
      <Link href={sortHref(path, state, column)} className={active ? "text-ink" : "text-ink-muted"}>
        {label}
        {active ? (state.dir === "asc" ? " ↑" : " ↓") : ""}
      </Link>
    </th>
  );
}

function accessLabel(user: { banned: boolean; disabled: boolean }) {
  if (user.banned && user.disabled) return "Blocked · orders off";
  if (user.banned) return "Sign-in blocked";
  if (user.disabled) return "Orders off";
  return "Active";
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string }>;
}) {
  const state = listState(await searchParams, "createdAt");
  const sort = sorts.some((item) => item.value === state.sort) ? state.sort : "createdAt";
  const where = {
    ...(state.q ? { OR: [{ email: { contains: state.q } }, { name: { contains: state.q } }, { signupIp: { contains: state.q } }, { discordName: { contains: state.q } }] } : {}),
    ...(state.filter === "owner" ? { role: "owner" } : state.filter === "" ? { role: "customer" } : {}),
    ...(state.filter === "banned" ? { banned: true } : {}),
    ...(state.filter === "disabled" ? { disabled: true } : {}),
    ...(state.filter === "verified" ? { emailVerified: true } : {}),
    ...(state.filter === "unverified" ? { emailVerified: false } : {}),
    ...(state.filter === "2fa" ? { twoFactorEnabled: true } : {}),
  };
  const listStateValue = { ...state, sort };
  const [users, total, t] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { [sort]: state.dir },
      skip: (state.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { orders: true, sessions: true } } },
    }),
    prisma.user.count({ where }),
    getTranslations("admin"),
  ]);
  const path = "/admin/customers";
  return (
    <section>
      <h1 className="h1">{t("customers")}</h1>
      <ListToolbar
        path={path}
        state={listStateValue}
        total={total}
        sorts={sorts}
        filters={[
          { value: "", label: "Customers" },
          { value: "verified", label: "Email verified" },
          { value: "unverified", label: "Email unverified" },
          { value: "2fa", label: "2FA on" },
          { value: "banned", label: "Sign-in blocked" },
          { value: "disabled", label: "Orders off" },
          { value: "owner", label: "Owners" },
        ]}
        searchLabel={t("search")}
      />
      {users.length === 0 ? <p className="mt-6 text-ink-muted">{t("emptyCustomers")}</p> : null}
      <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[72rem] text-left text-sm">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <SortHead label="Customer" column="name" state={listStateValue} path={path} />
              <SortHead label="Email" column="email" state={listStateValue} path={path} />
              <SortHead label="Balance" column="balancePence" state={listStateValue} path={path} className="text-right" />
              <SortHead label="Joined" column="createdAt" state={listStateValue} path={path} />
              <SortHead label="Sign-up IP" column="signupIp" state={listStateValue} path={path} />
              <SortHead label="Verified" column="emailVerified" state={listStateValue} path={path} />
              <SortHead label="2FA" column="twoFactorEnabled" state={listStateValue} path={path} />
              <th className="px-3 py-3 font-medium">Orders</th>
              <SortHead label="Discord" column="discordName" state={listStateValue} path={path} />
              <th className="px-3 py-3 font-medium">Access</th>
              <th className="px-3 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                <td className="px-3 py-3">
                  <Link href={`/admin/customers/${user.id}`} className="flex items-center gap-2 text-ink">
                    <img src={user.image || avatarFor(user.id)} alt="" className="size-8 rounded-lg" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{user.name}</span>
                      <span className="block truncate text-xs text-ink-muted">{user.role}</span>
                    </span>
                  </Link>
                </td>
                <td className="max-w-[14rem] truncate px-3 py-3">
                  <Link href={`/admin/customers/${user.id}`} className="text-ink">
                    {user.email}
                  </Link>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  <span className="figure">{formatPence(user.balancePence)}</span>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatDateTime(user.createdAt)}</td>
                <td className="max-w-[9rem] truncate px-3 py-3 text-ink-muted">{user.signupIp || "—"}</td>
                <td className="px-3 py-3">{user.emailVerified ? "Verified" : "Unverified"}</td>
                <td className="px-3 py-3">{user.twoFactorEnabled ? "On" : "Off"}</td>
                <td className="px-3 py-3 tabular-nums">{user._count.orders}</td>
                <td className="max-w-[8rem] truncate px-3 py-3 text-ink-muted">{user.discordName || "—"}</td>
                <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{accessLabel(user)}</td>
                <td className="px-3 py-3">
                  <div className="flex justify-end">
                    <RowActions
                      plain
                      label={`Actions for ${user.name}`}
                      items={[
                        { label: "Open customer", icon: <Eye size={16} strokeWidth={1.5} />, href: `/admin/customers/${user.id}` },
                        { label: "View as user", icon: <Eye size={16} strokeWidth={1.5} />, action: impersonateAction, fields: { userId: user.id, return: listHref(path, listStateValue) } },
                        {
                          label: user.banned ? "Allow sign-in" : "Block sign-in",
                          icon: user.banned ? <ShieldCheck size={16} strokeWidth={1.5} /> : <Ban size={16} strokeWidth={1.5} />,
                          action: setUserAccessAction,
                          fields: { userId: user.id, field: "banned", value: user.banned ? "0" : "1" },
                          danger: !user.banned,
                        },
                        {
                          label: user.disabled ? "Allow orders" : "Turn orders off",
                          icon: user.disabled ? <Package size={16} strokeWidth={1.5} /> : <PackageX size={16} strokeWidth={1.5} />,
                          action: setUserAccessAction,
                          fields: { userId: user.id, field: "disabled", value: user.disabled ? "0" : "1" },
                        },
                      ]}
                    >
                      <span className="sr-only">Actions</span>
                    </RowActions>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
