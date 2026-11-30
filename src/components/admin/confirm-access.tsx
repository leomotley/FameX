"use client";

import { useState } from "react";
import { Ban, X } from "lucide-react";
import { setUserAccessAction } from "@/lib/actions/admin";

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
