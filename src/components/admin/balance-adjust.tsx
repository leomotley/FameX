"use client";

import { useActionState, useEffect, useState } from "react";
import { X } from "lucide-react";
import { adjustBalanceAction } from "@/lib/actions/admin";
import { formatPence } from "@/lib/format";
import { toast } from "../toast";

function parseDelta(raw: string) {
  const trimmed = raw.trim().replace(/£/g, "").replace(/,/g, "");
  const negative = trimmed.startsWith("-");
  const value = Number(negative ? trimmed.slice(1) : trimmed);
  if (!Number.isFinite(value)) return null;
  return Math.round((negative ? -value : value) * 100);
}

function showPounds(pence: number) {
  return formatPence(pence);
}

export function BalanceAdjust({
  userId,
  balancePence,
  userName,
  userEmail,
  userImage,
  variant = "card",
}: {
  userId: string;
  balancePence: number;
  userName?: string;
  userEmail?: string;
  userImage?: string | null;
  variant?: "card" | "modal-trigger";
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [state, action] = useActionState(adjustBalanceAction, null);
  const delta = parseDelta(amount);
  const ready = delta != null && delta !== 0 && reason.trim().length >= 2;
  const next = delta == null ? balancePence : balancePence + delta;

  useEffect(() => {
    if (!state?.ok) return;
    setOpen(false);
    setAmount("");
    setReason("");
    toast("Balance updated.");
  }, [state]);

  const fields = (
    <>
      <input type="hidden" name="userId" value={userId} />
      <label className="fx-field">
        <span className="fx-label">Amount</span>
        <input className="fx-input" name="amount" inputMode="decimal" placeholder="£ 10 or -10" required value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      <label className="fx-field">
        <span className="fx-label">Reason</span>
        <input className="fx-input" name="reason" placeholder="Shown in the ledger" required minLength={2} value={reason} onChange={(event) => setReason(event.target.value)} />
      </label>
      <button type="button" className="fx-btn fx-btn-outline w-full" disabled={!ready} onClick={() => setOpen(true)}>
        Review change
      </button>
    </>
  );

  const dialog = open ? (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
      <form action={action} className="grid w-[min(26rem,100%)] gap-4 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true" aria-labelledby="balance-review-title">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="amount" value={amount} />
        <input type="hidden" name="reason" value={reason} />
        <div className="flex items-start justify-between gap-3">
          <h2 id="balance-review-title" className="h3">
            Review balance change
          </h2>
          <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>
        {userName ? (
          <div className="flex items-center gap-3">
            {userImage ? <img src={userImage} alt="" className="size-10 rounded-lg" /> : null}
            <div className="min-w-0">
              <p className="truncate font-medium">{userName}</p>
              <p className="truncate text-sm text-ink-muted">{userEmail}</p>
            </div>
          </div>
        ) : null}
        <dl className="grid gap-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-muted">Current balance</dt>
            <dd className="figure">{showPounds(balancePence)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-muted">Change</dt>
            <dd className={`figure ${delta != null && delta > 0 ? "text-accent-text" : delta != null && delta < 0 ? "text-danger" : ""}`}>
              {delta == null ? "—" : `${delta > 0 ? "+" : ""}${showPounds(delta)}`}
            </dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-line pt-2">
            <dt className="text-ink-muted">New balance</dt>
            <dd className="stat text-base">{showPounds(next)}</dd>
          </div>
        </dl>
        <p className="rounded-[12px] bg-surface px-3 py-2 text-sm text-ink-muted">{reason.trim()}</p>
        <p className="text-xs text-ink-muted">Recorded in the ledger and the audit log.</p>
        {state?.ok === false ? <p className="text-sm text-danger">That change was not applied.</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button className="fx-btn fx-btn-primary">Apply change</button>
        </div>
      </form>
    </div>
  ) : null;

  if (variant === "modal-trigger") {
    return (
      <>
        <button type="button" className="fx-btn fx-btn-primary" onClick={() => document.getElementById(`balance-card-${userId}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}>
          Adjust balance
        </button>
        {dialog}
      </>
    );
  }

  return (
    <form id={`balance-card-${userId}`} action={action} className="grid gap-3 rounded-[16px] border border-line bg-surface p-4">
      <h2 className="h3">Adjust balance</h2>
      {fields}
      {dialog}
    </form>
  );
}
