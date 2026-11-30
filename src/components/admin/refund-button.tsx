"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { customerOrderAction } from "@/lib/actions/admin";

export function RefundButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="fx-icon-btn" aria-label="Refund" onClick={() => setOpen(true)}>
        <Undo2 size={16} strokeWidth={1.5} />
      </button>
      {open ? (
        <form action={customerOrderAction} className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <div className="grid w-[min(24rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" onClick={(event) => event.stopPropagation()}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="intent" value="refund" />
            <p className="text-sm">Refund this order to the customer&apos;s balance.</p>
            <label className="fx-field">
              <span className="fx-label">Reason</span>
              <input className="fx-input" name="reason" required minLength={2} maxLength={240} />
            </label>
            <div className="flex gap-2">
              <button type="button" className="fx-btn fx-btn-outline" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="fx-btn fx-btn-danger">Confirm refund</button>
            </div>
          </div>
        </form>
      ) : null}
    </>
  );
}
