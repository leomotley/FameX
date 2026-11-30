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
  { value: "balancePence", label: "Balance" },
  { value: "email", label: "Email" },
];

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string }>;
}) {
  const state = listState(await searchParams, "createdAt");
  const sort = sorts.some((item) => item.value === state.sort) ? state.sort : "createdAt";
  const where = {
    ...(state.q ? { OR: [{ email: { contains: state.q } }, { name: { contains: state.q } }] } : {}),
    ...(state.filter === "owner" ? { role: "owner" } : state.filter === "" ? { role: "customer" } : {}),
    ...(state.filter === "banned" ? { banned: true } : {}),
    ...(state.filter === "disabled" ? { disabled: true } : {}),
  };
  const [users, total, t] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { [sort]: state.dir }, skip: (state.page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.user.count({ where }),
    getTranslations("admin"),
  ]);
  return (
    <section>
      <h1 className="h1">{t("customers")}</h1>
      <ListToolbar
        path="/admin/customers"
        state={{ ...state, sort }}
        total={total}
        sorts={sorts}
        filters={[
          { value: "", label: "Customers" },
          { value: "banned", label: "Sign-in blocked" },
          { value: "disabled", label: "Orders off" },
          { value: "owner", label: "Owners" },
        ]}
        searchLabel={t("search")}
      />
      {users.length === 0 ? <p className="mt-6 text-ink-muted">{t("emptyCustomers")}</p> : null}
      <div className="mt-4 grid gap-2">
        {users.map((user) => (
          <RowActions
            key={user.id}
            href={`/admin/customers/${user.id}`}
            label={`Actions for ${user.name}`}
            items={[
              { label: "View as user", icon: <Eye size={16} strokeWidth={1.5} />, action: impersonateAction, fields: { userId: user.id, return: listHref("/admin/customers", { ...state, sort }) } },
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
            <p className="flex items-center gap-2 truncate">
              <img src={user.image || avatarFor(user.id)} alt="" className="size-8 rounded-lg" />
              <span className="truncate">{user.name} · {user.email}</span>
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              <span className="figure">{formatPence(user.balancePence)}</span>
              {" · "}
              {formatDateTime(user.createdAt)}
              {user.signupIp ? ` · ${user.signupIp}` : ""}
              {user.emailVerified ? " · email verified" : " · email unverified"}
              {user.twoFactorEnabled ? " · 2FA on" : " · 2FA off"}
              {user.banned ? " · sign-in blocked" : ""}
              {user.disabled ? " · orders off" : ""}
            </p>
          </RowActions>
        ))}
      </div>
    </section>
  );
}
