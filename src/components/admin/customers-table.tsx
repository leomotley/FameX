"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Ban, Check, Download, Eye, MoreHorizontal, X } from "lucide-react";
import { RowActions } from "@/components/admin/row-actions";
import { SortHead } from "@/components/admin/sort-head";
import { impersonateAction, setUserAccessAction } from "@/lib/actions/admin";
import { listHref, type ListState } from "@/lib/admin-list";
import { avatarFor } from "@/lib/avatars";
import { FxImg } from "../fx-img";
import { ThemeIcon } from "@/components/theme-icon";

export type CustomerRow = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  balance: string;
  orders: number;
  joined: string;
  lastActive: string;
  activeDays: number;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  discord: string | null;
  banned: boolean;
  disabled: boolean;
  role: string;
  levelName: string;
  levelColor: string;
  levelColorLight: string;
  levelColorTextLight: string;
  levelIcon: string;
  levelIconLight: string;
  toppedUp: string;
};

function Mark({ on }: { on: boolean }) {
  return (
    <span className="mx-auto grid size-4 place-items-center">
      {on ? <Check size={16} strokeWidth={2} className="text-accent-text" /> : <span className="text-ink-muted">—</span>}
    </span>
  );
}

export function CustomersTable({
  rows,
  state,
  path,
}: {
  rows: CustomerRow[];
  state: ListState;
  path: string;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const allIds = useMemo(() => rows.map((row) => row.id), [rows]);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.includes(id));

  function toggleAll() {
    setSelected(allSelected ? [] : allIds);
  }

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  const exportHref =
    selected.length > 0
      ? `/api/admin/export?kind=customers&ids=${selected.join(",")}`
      : `/api/admin/export?kind=customers${state.q ? `&q=${encodeURIComponent(state.q)}` : ""}${state.filter ? `&filter=${encodeURIComponent(state.filter)}` : ""}`;

  return (
    <div className="mt-4">
      {selected.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-[12px] bg-accent-subtle px-3 py-2 text-sm">
          <span className="font-medium">{selected.length} selected</span>
          <a className="fx-btn fx-btn-outline fx-btn-sm" href={exportHref}>
            <Download size={14} strokeWidth={1.5} />
            Export
          </a>
          <button type="button" className="fx-btn fx-btn-outline fx-btn-sm" onClick={() => setConfirmSuspend(true)}>
            <Ban size={14} strokeWidth={1.5} />
            Suspend
          </button>
          <button type="button" className="fx-btn fx-btn-ghost fx-btn-sm" onClick={() => setSelected([])}>
            Clear
          </button>
        </div>
      ) : null}
      {confirmSuspend ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <div className="grid w-[min(24rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true">
            <div className="flex items-start justify-between gap-3">
              <h2 className="h3">Suspend {selected.length} customer{selected.length === 1 ? "" : "s"}?</h2>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setConfirmSuspend(false)}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-sm text-ink-muted">They will not be able to sign in until you allow it again.</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="fx-btn fx-btn-outline" onClick={() => setConfirmSuspend(false)}>
                Cancel
              </button>
              <form action={setUserAccessAction}>
                {selected.map((id) => (
                  <input key={id} type="hidden" name="userIds" value={id} />
                ))}
                <input type="hidden" name="field" value="banned" />
                <input type="hidden" name="value" value="1" />
                <button className="fx-btn fx-btn-danger" type="submit">
                  Suspend
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[56rem] text-left text-sm">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <th className="w-10 px-3 py-3">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" className="accent-[var(--accent)]" />
              </th>
              <SortHead label="Customer" column="name" state={state} path={path} />
              <SortHead label="Level" column="loyaltyPence" state={state} path={path} />
              <SortHead label="Topped up" column="loyaltyPence" state={state} path={path} className="text-right" />
              <SortHead label="Balance" column="balancePence" state={state} path={path} className="text-right" />
              <SortHead label="Orders" column="orders" state={state} path={path} className="text-right" />
              <SortHead label="Last active" column="lastSeenAt" state={state} path={path} />
              <SortHead label="Days" column="loginDays" state={state} path={path} className="text-right" />
              <SortHead label="Joined" column="createdAt" state={state} path={path} />
              <SortHead label="Verified" column="emailVerified" state={state} path={path} className="text-center" />
              <SortHead label="2FA" column="twoFactorEnabled" state={state} path={path} className="text-center" />
              <SortHead label="Discord" column="discordName" state={state} path={path} className="text-center" />
              <th className="px-3 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((user) => {
              const on = selected.includes(user.id);
              return (
                <tr key={user.id} className={`border-b border-line last:border-0 ${on ? "bg-accent-subtle" : "hover:bg-surface/70"}`}>
                  <td className="px-3 py-3">
                    <input type="checkbox" checked={on} onChange={() => toggle(user.id)} aria-label={`Select ${user.name}`} className="accent-[var(--accent)]" />
                  </td>
                  <td className="px-3 py-3">
                    <Link href={`/admin/customers/${user.id}`} prefetch={false} className="flex items-center gap-3 text-ink">
                      <FxImg src={user.image || avatarFor(user.id)} alt="" width={32} height={32} className="size-8 rounded-full" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{user.name}</span>
                        <span className="block truncate text-xs text-ink-muted">
                          {user.role === "admin"
                            ? "Admin · "
                            : user.role === "owner"
                              ? "Owner · "
                              : user.role === "helper"
                                ? "Helper · "
                                : user.role === "reseller"
                                  ? "Reseller · "
                                  : ""}
                          {user.email}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className="fx-level inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium"
                      style={{
                        ["--level" as string]: user.levelColor,
                        ["--level-light" as string]: user.levelColorLight,
                        ["--level-text-light" as string]: user.levelColorTextLight,
                        color: "var(--level-text)",
                        borderColor: "color-mix(in srgb, var(--level-ink) 40%, transparent)",
                        background: "var(--level-fill)",
                      }}
                    >
                      {user.levelIcon ? <ThemeIcon dark={user.levelIcon} light={user.levelIconLight} size={14} /> : null}
                      {user.levelName}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{user.toppedUp}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <span className="figure">{user.balance}</span>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{user.orders}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{user.lastActive}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-ink-muted">{user.activeDays || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{user.joined}</td>
                  <td className="px-3 py-3">
                    <Mark on={user.emailVerified} />
                  </td>
                  <td className="px-3 py-3">
                    <Mark on={user.twoFactorEnabled} />
                  </td>
                  <td className="px-3 py-3">
                    <Mark on={Boolean(user.discord)} />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end">
                      <RowActions
                        plain
                        label={`Actions for ${user.name}`}
                        items={[
                          { label: "Open customer", icon: <Eye size={16} strokeWidth={1.5} />, href: `/admin/customers/${user.id}` },
                          ...(user.role === "customer"
                            ? [
                                {
                                  label: "View as user",
                                  icon: <Eye size={16} strokeWidth={1.5} />,
                                  action: impersonateAction,
                                  fields: { userId: user.id, return: listHref(path, state) },
                                },
                              ]
                            : []),
                          ...(user.role !== "owner"
                            ? [
                                {
                                  label: user.banned ? "Allow sign-in" : "Suspend",
                                  icon: <Ban size={16} strokeWidth={1.5} />,
                                  action: setUserAccessAction,
                                  fields: { userId: user.id, field: "banned", value: user.banned ? "0" : "1" },
                                  danger: !user.banned,
                                  confirm: user.banned ? undefined : ("simple" as const),
                                },
                              ]
                            : []),
                        ]}
                      >
                        <MoreHorizontal size={16} strokeWidth={1.5} />
                      </RowActions>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
