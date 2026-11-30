"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { dismissDiscordPromptAction } from "@/lib/actions/discord-prompt";
import { formatPence } from "@/lib/format";
import { DiscordOAuthButton } from "./discord-oauth-button";

export function DiscordJoinPrompt({ inviteUrl, welcomePence = 0 }: { inviteUrl: string; welcomePence?: number }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
      <div className="grid w-[min(26rem,100%)] gap-4 rounded-[20px] border border-line bg-bg p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="discord-join-title">
        <div className="flex items-start justify-between gap-3">
          <h2 id="discord-join-title" className="font-display text-2xl font-bold tracking-[-0.03em]">
            Connect Discord
          </h2>
          <form action={dismissDiscordPromptAction}>
            <button type="submit" className="fx-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
              <X size={16} strokeWidth={1.5} />
            </button>
          </form>
        </div>
        <p className="text-sm text-ink-muted">
          {welcomePence > 0
            ? `Connect Discord to claim your ${formatPence(welcomePence)} welcome balance. You also get support and giveaways in the FameX server.`
            : "Connect Discord to unlock your welcome balance, support, and giveaways."}
        </p>
        <div className="grid gap-2">
          <DiscordOAuthButton mode="link" callbackURL="/dashboard" label="Connect Discord" className="fx-btn fx-btn-primary w-full" />
          {inviteUrl ? (
            <a className="fx-btn fx-btn-outline w-full" href={inviteUrl} target="_blank" rel="noreferrer">
              Join the server
            </a>
          ) : null}
          <form action={dismissDiscordPromptAction}>
            <button type="submit" className="fx-btn fx-btn-ghost w-full" onClick={() => setOpen(false)}>
              Not now
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
