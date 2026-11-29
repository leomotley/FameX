"use client";

import { useActionState, useEffect, useState } from "react";
import { adjustBalanceAction } from "@/lib/actions/admin";
import { toast } from "../toast";

function showPounds(raw: string) {
  const trimmed = raw.trim().replace(/£/g, "").replace(/,/g, "");
  const negative = trimmed.startsWith("-");
  const value = Number(negative ? trimmed.slice(1) : trimmed);
  if (!Number.isFinite(value)) return raw.trim();
  const [whole, fraction = "00"] = value.toFixed(2).split(".");
  const grouped = Number(whole).toLocaleString("en-GB");
  return `${negative ? "−" : ""}£${grouped}${fraction === "00" ? "" : `.${fraction}`}`;
}

export function BalanceAdjust({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [state, action] = useActionState(adjustBalanceAction, null);
  const ready = amount.trim().length > 0 && reason.trim().length >= 2;
  useEffect(() => {
    if (!state?.ok) return;
    setOpen(false);
    setAmount("");
    setReason("");
    toast("Balance updated.");
  }, [state]);
  return (
    <form action={action} className="grid gap-3 rounded-[16px] border border-line bg-surface p-4">
      <input type="hidden" name="userId" value={userId} />
      <h2 className="h3">Balance</h2>
      <label className="fx-field">
        <span className="fx-label">Amount in pounds</span>
        <input className="fx-input" name="amount" inputMode="decimal" placeholder="10 or -10" required value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      <label className="fx-field">
        <span className="fx-label">Reason</span>
        <input className="fx-input" name="reason" required minLength={2} value={reason} onChange={(event) => setReason(event.target.value)} />
      </label>
      <button type="button" className="fx-btn fx-btn-outline w-fit" disabled={!ready} onClick={() => setOpen(true)}>
        Review change
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <div className="grid w-[min(24rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true">
            <p className="text-sm">Change the balance by {showPounds(amount)}.</p>
            <p className="text-sm text-ink-muted">{reason.trim()}</p>
            {state?.ok === false ? <p className="text-sm text-danger">That change was not applied.</p> : null}
            <div className="flex gap-2">
              <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="fx-btn fx-btn-primary">Confirm</button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
