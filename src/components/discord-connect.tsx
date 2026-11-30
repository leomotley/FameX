"use client";

import { useActionState } from "react";
import { FxImg } from "./fx-img";
import { DiscordOAuthButton } from "@/components/discord-oauth-button";
import { discordUnlinkAction, type DiscordState } from "@/lib/actions/discord";

export function DiscordConnect({
  linkedName,
  avatarUrl,
  oauthEnabled,
  canDisconnect,
}: {
  linkedName: string;
  avatarUrl: string;
  oauthEnabled: boolean;
  canDisconnect: boolean;
}) {
  const [unlinkState, unlinkAction, unlinkPending] = useActionState(discordUnlinkAction, {} as DiscordState);
  return (
    <div className="mt-4 grid gap-3">
      {linkedName ? (
        <p className="flex items-center gap-2 text-sm text-ink">
          {avatarUrl ? <FxImg src={avatarUrl} alt="" width={24} height={24} className="size-6 rounded-full" /> : null}
          Connected as {linkedName}
        </p>
      ) : (
        <p className="text-sm text-ink-muted">Not connected.</p>
      )}
      {unlinkState.notice ? <p className="text-sm text-accent-text">Disconnected.</p> : null}
      {unlinkState.error === "only" ? <p className="text-sm text-danger">Set a password before disconnecting Discord. It is the only way to sign in.</p> : null}
      <div className="flex flex-wrap gap-2">
        {oauthEnabled ? (
          <DiscordOAuthButton
            mode="link"
            callbackURL="/account"
            label={linkedName ? "Reconnect Discord" : "Connect Discord"}
            className="fx-btn fx-btn-primary"
          />
        ) : (
          <p className="text-sm text-ink-muted">Discord sign-in is not available yet.</p>
        )}
        {linkedName && canDisconnect ? (
          <form action={unlinkAction}>
            <button className="fx-btn fx-btn-outline" disabled={unlinkPending}>
              Disconnect
            </button>
          </form>
        ) : null}
        {linkedName && !canDisconnect ? <p className="text-sm text-ink-muted">Discord is the only way into this account. Set a password before disconnecting it.</p> : null}
      </div>
    </div>
  );
}
