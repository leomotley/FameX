"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Eye } from "lucide-react";
import { impersonateAction } from "@/lib/actions/admin";
import { Tip } from "./tip";

export function ImpersonateDialog({
  userId,
  name,
  label,
  confirm,
  cancel,
  returnTo,
}: {
  userId: string;
  name: string;
  label: string;
  confirm: string;
  cancel: string;
  returnTo: string;
}) {
  return (
    <Dialog.Root>
      <Tip label={label}>
        <Dialog.Trigger asChild>
          <button type="button" className="fx-icon-btn" aria-label={label}>
            <Eye size={16} strokeWidth={1.5} />
          </button>
        </Dialog.Trigger>
      </Tip>
      <Dialog.Portal>
        <Dialog.Overlay className="fx-overlay fixed inset-0 z-[80] bg-black/60 backdrop-blur-md" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[90] w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[16px] border border-line bg-bg p-6">
          <Dialog.Title className="h3">View as {name}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-ink-muted">You will see FameX with this account&apos;s balance and permissions.</Dialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close className="fx-btn fx-btn-ghost fx-btn-sm">{cancel}</Dialog.Close>
            <form action={impersonateAction}>
              <input type="hidden" name="userId" value={userId} />
              <input type="hidden" name="return" value={returnTo} />
              <button className="fx-btn fx-btn-primary fx-btn-sm">{confirm}</button>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
