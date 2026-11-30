"use client";

import { useActionState, useState } from "react";
import { Shield, X } from "lucide-react";
import { setUserRoleAction } from "@/lib/actions/admin";

const OPTIONS = [
  { value: "customer", label: "Customer" },
  { value: "helper", label: "Helper" },
  { value: "reseller", label: "Reseller" },
  { value: "admin", label: "Admin" },
] as const;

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
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(role === "admin" || role === "helper" || role === "reseller" || role === "customer" ? role : "customer");
  const [state, action, pending] = useActionState(setUserRoleAction, null);
  const choices = OPTIONS.filter((item) => item.value !== "admin" || canMakeAdmin);
  const needsCode = picked === "admin" && role !== "admin";
  const blocked = needsCode && !hasTwoFactor;

  return (
    <>
      <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(true)}>
        <Shield size={16} strokeWidth={1.5} />
        Role
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <form action={action} className="grid w-[min(24rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true">
            <input type="hidden" name="userId" value={userId} />
            <div className="flex items-start justify-between gap-3">
              <h2 className="h3">Role for {name}</h2>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-sm text-ink-muted">Helper and Reseller sync to Discord when their account is linked. Admin unlocks the admin panel.</p>
            <label className="fx-field">
              <span className="fx-label">Role</span>
              <select className="fx-input" name="role" value={picked} onChange={(event) => setPicked(event.target.value)}>
                {choices.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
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
              <button className="fx-btn fx-btn-primary" type="submit" disabled={blocked || pending || picked === role}>
                Save role
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
