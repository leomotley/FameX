"use client";

import { useActionState, useState } from "react";
import { X } from "lucide-react";
import { adjustBalanceAction } from "@/lib/actions/admin";
import { formatPence } from "@/lib/format";
import { FxImg } from "../fx-img";
import { toast } from "../toast";

function parseDelta(raw: string) {
  const trimmed = raw.trim().replace(/£/g, "").replace(/,/g, "");
  const negative = trimmed.startsWith("-");
  const value = Number(negative ? trimmed.slice(1) : trimmed);
  if (!Number.isFinite(value)) return null;
  return Math.round((negative ? -value : value) * 100);
}

export function BalanceAdjust({
  userId,
  balancePence,
  userName,
  userEmail,
  userImage,
}: {
  userId: string;
  balancePence: number;
  userName?: string;
  userEmail?: string;
  userImage?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState(async (_prev: { ok: boolean } | null, formData: FormData) => {
    const result = await adjustBalanceAction(_prev, formData);
    if (result?.ok) {
      setOpen(false);
      setAmount("");
      setReason("");
      toast("Balance updated.");
    }
    return result;
  }, null);
  const delta = parseDelta(amount);
  const ready = delta != null && delta !== 0 && reason.trim().length >= 2;
  const next = delta == null ? balancePence : balancePence + delta;

  return (
    <>
      <button type="button" className="fx-btn fx-btn-primary" onClick={() => setOpen(true)}>
        Adjust balance
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <form action={formAction} className="grid w-[min(26rem,100%)] gap-4 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true" aria-labelledby="balance-adjust-title">
            <input type="hidden" name="userId" value={userId} />
            <div className="flex items-start justify-between gap-3">
              <h2 id="balance-adjust-title" className="h3">
                Adjust balance
              </h2>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            {userName ? (
              <div className="flex items-center gap-3">
                {userImage ? <FxImg src={userImage} alt="" width={40} height={40} className="size-10 rounded-lg" /> : null}
                <div className="min-w-0">
                  <p className="truncate font-medium">{userName}</p>
                  <p className="truncate text-sm text-ink-muted">{userEmail}</p>
                </div>
              </div>
            ) : null}
            <div className="rounded-[12px] bg-surface px-3 py-3">
              <p className="text-sm text-ink-muted">Current balance</p>
              <p className="stat text-xl">{formatPence(balancePence)}</p>
            </div>
            <label className="fx-field">
              <span className="fx-label">Amount</span>
              <input className="fx-input" name="amount" inputMode="decimal" placeholder="£ 10 or -10" required value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
            <label className="fx-field">
              <span className="fx-label">Reason</span>
              <input className="fx-input" name="reason" placeholder="Shown in the ledger" required minLength={2} value={reason} onChange={(event) => setReason(event.target.value)} />
            </label>
            <div className="flex justify-between gap-3 text-sm">
              <span className="text-ink-muted">New balance</span>
              <span className="figure">{formatPence(next)}</span>
            </div>
            {state?.ok === false ? <p className="text-sm text-danger">That change was not applied.</p> : null}
            <div className="flex justify-end gap-2">
              <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="fx-btn fx-btn-primary" disabled={!ready || pending}>
                Apply change
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
