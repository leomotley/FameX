"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

function DiscordMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M20.317 4.37a19.8 19.8 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.3 18.3 0 0 0-5.487 0 12.6 12.6 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.7 19.7 0 0 0 3.677 4.37a.09.09 0 0 0-.041.03C.533 9.047-.32 13.58.099 18.057a.08.08 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.127c.126-.094.252-.192.372-.292a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .079.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.8 19.8 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.041-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export function DiscordOAuthButton({
  mode = "signin",
  callbackURL = "/dashboard",
  label,
  className = "fx-btn fx-btn-outline w-full",
}: {
  mode?: "signin" | "link";
  callbackURL?: string;
  label?: string;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setPending(true);
    setError("");
    try {
      const errorCallbackURL = mode === "link" ? "/account" : "/sign-in";
      const result =
        mode === "link"
          ? await authClient.linkSocial({ provider: "discord", callbackURL, errorCallbackURL })
          : await authClient.signIn.social({ provider: "discord", callbackURL, errorCallbackURL });
      if (result?.error) {
        setError(result.error.message || "Discord sign-in failed.");
        setPending(false);
      }
    } catch {
      setError("Discord sign-in failed.");
      setPending(false);
    }
  }

  return (
    <div className="grid gap-2">
      <button type="button" className={className} onClick={start} disabled={pending}>
        <DiscordMark className="size-4 shrink-0" />
        {pending ? "…" : label || (mode === "link" ? "Connect Discord" : "Continue with Discord")}
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function AuthDiscordDivider() {
  return (
    <div className="flex items-center gap-3 py-1">
      <span className="h-px flex-1 bg-line" />
      <span className="text-xs uppercase tracking-[0.08em] text-ink-muted">or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
