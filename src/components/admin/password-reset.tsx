"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, Link2, X } from "lucide-react";
import { adminPasswordResetLinkAction, adminResetPasswordAction, type AdminState } from "@/lib/actions/admin";

function PasswordResetPanel({
  userId,
  name,
  email,
  onClose,
}: {
  userId: string;
  name: string;
  email: string;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"menu" | "reset" | "link">("menu");
  const [resetState, resetAction, resetPending] = useActionState(adminResetPasswordAction, {} as AdminState);
  const [linkState, linkAction, linkPending] = useActionState(adminPasswordResetLinkAction, {} as AdminState);
  const [copied, setCopied] = useState(false);
  const password = resetState.password;
  const link = linkState.link;

  async function copy(value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  return (
    <div className="grid w-[min(26rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" role="dialog" aria-modal="true">
      <div className="flex items-start justify-between gap-3">
        <h2 className="h3">{mode === "menu" ? `Password for ${name}` : mode === "reset" ? "Reset password" : "Reset link"}</h2>
        <button type="button" className="fx-icon-btn" aria-label="Close" onClick={onClose}>
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>

      {mode === "menu" ? (
        <>
          <p className="text-sm text-ink-muted">Set a new password now, or make a one-time link that lasts 24 hours.</p>
          <div className="grid gap-2">
            <button type="button" className="fx-btn fx-btn-outline justify-start" onClick={() => setMode("reset")}>
              <KeyRound size={16} strokeWidth={1.5} />
              Reset password
            </button>
            <button type="button" className="fx-btn fx-btn-outline justify-start" onClick={() => setMode("link")}>
              <Link2 size={16} strokeWidth={1.5} />
              Create reset link
            </button>
          </div>
        </>
      ) : null}

      {mode === "reset" && !password ? (
        <>
          <p className="text-sm text-ink-muted">
            This replaces the password for {email} and signs them out everywhere. You will see the new password once so you can pass it on.
          </p>
          {resetState.error ? <p className="text-sm text-danger">{resetState.error}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className="fx-btn fx-btn-outline" onClick={() => setMode("menu")}>
              Back
            </button>
            <form action={resetAction}>
              <input type="hidden" name="userId" value={userId} />
              <button className="fx-btn fx-btn-danger" type="submit" disabled={resetPending}>
                Reset password
              </button>
            </form>
          </div>
        </>
      ) : null}

      {mode === "reset" && password ? (
        <>
          <p className="text-sm text-ink-muted">Copy this password now. It will not be shown again.</p>
          <div className="flex items-center gap-2 rounded-[12px] border border-line bg-surface px-3 py-2">
            <code className="min-w-0 flex-1 break-all font-mono text-sm">{password}</code>
            <button type="button" className="fx-icon-btn" aria-label="Copy password" onClick={() => void copy(password)}>
              {copied ? <Check size={16} strokeWidth={1.5} className="text-accent-text" /> : <Copy size={16} strokeWidth={1.5} />}
            </button>
          </div>
          <div className="flex justify-end">
            <button type="button" className="fx-btn fx-btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </>
      ) : null}

      {mode === "link" && !link ? (
        <>
          <p className="text-sm text-ink-muted">
            Create a link for {email}. It lasts 24 hours. They must enter that same email on the page before choosing a new password.
          </p>
          {linkState.error ? <p className="text-sm text-danger">{linkState.error}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className="fx-btn fx-btn-outline" onClick={() => setMode("menu")}>
              Back
            </button>
            <form action={linkAction}>
              <input type="hidden" name="userId" value={userId} />
              <button className="fx-btn fx-btn-primary" type="submit" disabled={linkPending}>
                Create link
              </button>
            </form>
          </div>
        </>
      ) : null}

      {mode === "link" && link ? (
        <>
          <p className="text-sm text-ink-muted">Send this link. It expires in 24 hours and only works with {email}.</p>
          <div className="flex items-center gap-2 rounded-[12px] border border-line bg-surface px-3 py-2">
            <code className="min-w-0 flex-1 break-all font-mono text-xs">{link}</code>
            <button type="button" className="fx-icon-btn" aria-label="Copy link" onClick={() => void copy(link)}>
              {copied ? <Check size={16} strokeWidth={1.5} className="text-accent-text" /> : <Copy size={16} strokeWidth={1.5} />}
            </button>
          </div>
          <div className="flex justify-end">
            <button type="button" className="fx-btn fx-btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function PasswordResetTools({
  userId,
  name,
  email,
}: {
  userId: string;
  name: string;
  email: string;
}) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState(0);

  return (
    <>
      <button
        type="button"
        className="fx-btn fx-btn-outline"
        onClick={() => {
          setPanel((value) => value + 1);
          setOpen(true);
        }}
      >
        <KeyRound size={16} strokeWidth={1.5} />
        Password
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
          <PasswordResetPanel key={panel} userId={userId} name={name} email={email} onClose={() => setOpen(false)} />
        </div>
      ) : null}
    </>
  );
}
