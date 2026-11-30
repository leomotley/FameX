"use client";

import { useActionState, useState } from "react";
import { Shield, X } from "lucide-react";
import { setUserRoleAction } from "@/lib/actions/admin";
import { ThemeIcon } from "@/components/theme-icon";
import { ROLE_MARKS } from "@/lib/loyalty-levels";
import { encodeRoles, parseRoles } from "@/lib/roles";

const CHOICES = [
  { value: "helper" as const, mark: ROLE_MARKS.find((item) => item.match === "helper")! },
  { value: "reseller" as const, mark: ROLE_MARKS.find((item) => item.match === "reseller")! },
  { value: "admin" as const, mark: ROLE_MARKS.find((item) => item.match === "admin")! },
];

const customerMark = ROLE_MARKS.find((item) => item.match === "member")!;

export function RoleAssign({
  userId,
  name,
  role,
  hasTwoFactor,
  canMakeAdmin,
}: {
  userId: string;
  name: string;
  role: string;
  hasTwoFactor: boolean;
  canMakeAdmin: boolean;
}) {
  const initial = parseRoles(role).filter((item) => item === "helper" || item === "reseller" || item === "admin");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(initial);
  const [state, action, pending] = useActionState(setUserRoleAction, null);
  const choices = CHOICES.filter((item) => item.value !== "admin" || canMakeAdmin);
  const needsCode = picked.includes("admin") && !initial.includes("admin");
  const blocked = needsCode && !hasTwoFactor;
  const next = encodeRoles(picked);
  const unchanged = next === encodeRoles(initial);

  function toggle(value: string) {
    setPicked((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));
  }

  return (
    <>
      <button
        type="button"
        className="fx-btn fx-btn-outline"
        onClick={() => {
          setPicked(initial);
          setOpen(true);
        }}
      >
        <Shield size={16} strokeWidth={1.5} />
        Role
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <form action={action} className="grid w-[min(26rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true">
            <input type="hidden" name="userId" value={userId} />
            {picked.map((item) => (
              <input key={item} type="hidden" name="roles" value={item} />
            ))}
            <div className="flex items-start justify-between gap-3">
              <h2 className="h3">Roles for {name}</h2>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-sm text-ink-muted">Pick one or more. Helper and Reseller sync to Discord when linked. Admin unlocks the admin panel.</p>
            <div className="grid gap-2">
              {choices.map((item) => {
                const on = picked.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => toggle(item.value)}
                    aria-pressed={on}
                    className={`flex items-center gap-3 rounded-[14px] border px-3 py-2.5 text-left transition-colors ${on ? "border-transparent" : "border-line bg-surface/40 hover:bg-surface"}`}
                    style={
                      on
                        ? {
                            ["--level" as string]: item.mark.color,
                            ["--level-light" as string]: item.mark.colorLight,
                            ["--level-text-light" as string]: item.mark.colorTextLight,
                            color: "var(--level-text)",
                            borderColor: "color-mix(in srgb, var(--level-ink) 45%, transparent)",
                            background: "var(--level-fill)",
                          }
                        : undefined
                    }
                  >
                    <span
                      className="grid size-9 place-items-center rounded-[12px]"
                      style={{
                        background: on ? "color-mix(in srgb, var(--level-ink) 18%, transparent)" : "var(--surface-strong, transparent)",
                      }}
                    >
                      <ThemeIcon dark={item.mark.icon} light={item.mark.iconLight} size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{item.mark.name}</span>
                      <span className={`block text-xs ${on ? "opacity-80" : "text-ink-muted"}`}>
                        {item.value === "helper" ? "Discord Helper and helper perks" : item.value === "reseller" ? "Discord Reseller" : "Admin panel access"}
                      </span>
                    </span>
                    <span
                      className={`grid size-5 place-items-center rounded-full border text-[11px] font-bold ${on ? "border-transparent text-bg" : "border-line text-transparent"}`}
                      style={on ? { background: "var(--level-ink, currentColor)", color: "#0B0B0B" } : undefined}
                      aria-hidden
                    >
                      ✓
                    </span>
                  </button>
                );
              })}
            </div>
            {picked.length === 0 ? (
              <div
                className="flex items-center gap-2 rounded-[12px] border px-3 py-2 text-sm"
                style={{
                  ["--level" as string]: customerMark.color,
                  ["--level-light" as string]: customerMark.colorLight,
                  ["--level-text-light" as string]: customerMark.colorTextLight,
                  color: "var(--level-text)",
                  borderColor: "color-mix(in srgb, var(--level-ink) 35%, transparent)",
                  background: "var(--level-fill)",
                }}
              >
                <ThemeIcon dark={customerMark.icon} light={customerMark.iconLight} size={16} />
                Customer only
              </div>
            ) : null}
            {blocked ? <p className="text-sm text-danger">Turn on two-factor authentication on their account before making them an admin.</p> : null}
            {needsCode && hasTwoFactor ? (
              <label className="fx-field">
                <span className="fx-label">Your authenticator code</span>
                <input className="fx-input" name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" required />
              </label>
            ) : null}
            {state?.error ? <p className="text-sm text-danger">{state.error}</p> : null}
            <div className="flex justify-end gap-2">
              <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="fx-btn fx-btn-primary" type="submit" disabled={blocked || pending || unchanged}>
                Save roles
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
