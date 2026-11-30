"use client";

import { useActionState, useState } from "react";
import { Ban, Shield, X } from "lucide-react";
import { setUserAccessAction, setUserRoleAction } from "@/lib/actions/admin";

export function ConfirmSuspendButton({
  userId,
  banned,
}: {
  userId: string;
  banned: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (banned) {
    return (
      <form action={setUserAccessAction}>
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="field" value="banned" />
        <input type="hidden" name="value" value="0" />
        <button className="fx-btn fx-btn-outline">Allow sign-in</button>
      </form>
    );
  }

  return (
    <>
      <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(true)}>
        <Ban size={16} strokeWidth={1.5} />
        Suspend
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <div className="grid w-[min(24rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true">
            <div className="flex items-start justify-between gap-3">
              <h2 className="h3">Suspend this customer?</h2>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-sm text-ink-muted">They will not be able to sign in until you allow it again.</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <form action={setUserAccessAction}>
                <input type="hidden" name="userId" value={userId} />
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
    </>
  );
}

export function ConfirmRoleButton({
  userId,
  name,
  admin,
  hasTwoFactor,
}: {
  userId: string;
  name: string;
  admin: boolean;
  hasTwoFactor: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(setUserRoleAction, null);
  const title = admin ? `Remove admin from ${name}?` : `Make ${name} an admin?`;
  const body = admin
    ? "They will go back to a customer account and lose the admin panel."
    : "They will be able to manage orders, customers, payments, and support. They cannot change roles or site settings.";
  const blocked = !admin && !hasTwoFactor;

  return (
    <>
      <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(true)}>
        <Shield size={16} strokeWidth={1.5} />
        {admin ? "Remove admin" : "Make admin"}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <form action={action} className="grid w-[min(24rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true">
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="role" value={admin ? "customer" : "admin"} />
            <div className="flex items-start justify-between gap-3">
              <h2 className="h3">{title}</h2>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-sm text-ink-muted">{body}</p>
            {blocked ? <p className="text-sm text-danger">Turn on two-factor authentication on their account before making them an admin.</p> : null}
            {!admin && hasTwoFactor ? (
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
              <button className={admin ? "fx-btn fx-btn-danger" : "fx-btn fx-btn-primary"} type="submit" disabled={blocked || pending}>
                {admin ? "Remove admin" : "Make admin"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
