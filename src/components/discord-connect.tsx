"use client";

import Link from "next/link";
import { useActionState } from "react";
import { discordUnlinkAction, type DiscordState } from "@/lib/actions/discord";

export function DiscordConnect({ linkedName }: { linkedName: string }) {
  const [unlinkState, unlinkAction, unlinkPending] = useActionState(discordUnlinkAction, {} as DiscordState);
  return (
    <div className="mt-4 grid gap-3">
      {linkedName ? <p className="text-sm text-ink">Connected as {linkedName}</p> : <p className="text-sm text-ink-muted">Not connected.</p>}
      {unlinkState.notice ? <p className="text-sm text-accent-text">Disconnected.</p> : null}
      <div className="flex flex-wrap gap-2">
        <Link href="/discord" className="fx-btn fx-btn-primary">
          {linkedName ? "Connect a different account" : "Connect Discord"}
        </Link>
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
