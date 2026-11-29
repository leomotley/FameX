"use client";

import { useActionState } from "react";
import { discordCodeAction, discordUnlinkAction, type DiscordState } from "@/lib/actions/discord";

export function DiscordConnect({ linkedName }: { linkedName: string }) {
  const [codeState, codeAction, codePending] = useActionState(discordCodeAction, {} as DiscordState);
  const [unlinkState, unlinkAction, unlinkPending] = useActionState(discordUnlinkAction, {} as DiscordState);
  return (
    <div className="mt-4 grid gap-3">
      {linkedName ? <p className="text-sm text-ink">Connected as {linkedName}</p> : <p className="text-sm text-ink-muted">Not connected.</p>}
      {codeState.code ? (
        <p className="rounded-[16px] border border-line bg-surface px-4 py-3 text-sm">
          In Discord, run <span className="figure">/connect</span> and enter <span className="figure">{codeState.code}</span>. This code expires in 10 minutes.
        </p>
      ) : null}
      {codeState.error ? <p className="text-sm text-danger">{codeState.error}</p> : null}
      {unlinkState.notice ? <p className="text-sm text-accent-text">Disconnected.</p> : null}
      <div className="flex flex-wrap gap-2">
        <form action={codeAction}>
          <button className="fx-btn fx-btn-primary" disabled={codePending}>
            {linkedName ? "Connect a different account" : "Connect Discord"}
          </button>
        </form>
        {linkedName ? (
          <form action={unlinkAction}>
            <button className="fx-btn fx-btn-outline" disabled={unlinkPending}>
              Disconnect
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
