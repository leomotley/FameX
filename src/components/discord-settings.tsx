"use client";

import { useActionState } from "react";
import { registerDiscordAction, saveDiscordAction, type DiscordState } from "@/lib/actions/discord";
import { CopyUrl } from "./copy-url";
import { Field, TextInput } from "./ui/field";

export function DiscordSettings({
  applicationId,
  publicKey,
  tokenSet,
  endpoint,
}: {
  applicationId: string;
  publicKey: string;
  tokenSet: boolean;
  endpoint: string;
}) {
  const [state, action] = useActionState(saveDiscordAction, {} as DiscordState);
  const [registered, register] = useActionState(registerDiscordAction, {} as DiscordState);
  const install = applicationId
    ? `https://discord.com/oauth2/authorize?client_id=${applicationId}&permissions=0&integration_type=0&scope=bot%20applications.commands`
    : "";
  return (
    <section id="discord" className="scroll-mt-6 rounded-[16px] border border-line bg-surface p-5">
      <h2 className="h3">Discord</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Customers connect Discord from their account page, then use /balance, /services, /order, /orders, /ticket, and /tickets. Register commands again so /connect no longer asks for a code.
      </p>
      <div className="mt-4 grid gap-4">
        <div>
          <p className="fx-label">Interactions endpoint</p>
          <CopyUrl value={endpoint} label="Copy interactions endpoint" />
          <p className="fx-help mt-2">Paste this into the Discord application as the Interactions Endpoint URL.</p>
        </div>
        <form action={action} className="grid gap-4">
          <Field label="Application ID">
            <TextInput name="applicationId" defaultValue={applicationId} inputMode="numeric" autoComplete="off" />
          </Field>
          <Field label="Public key">
            <TextInput name="publicKey" defaultValue={publicKey} autoComplete="off" />
          </Field>
          <Field label="Bot token" hint={tokenSet ? "A token is saved. Leave this blank to keep it." : "From the Discord application, Bot page."}>
            <TextInput name="token" type="password" autoComplete="off" placeholder={tokenSet ? "Saved" : ""} />
          </Field>
          {state.error ? <p className="text-sm text-danger">Check the application ID, public key, and token.</p> : null}
          {state.notice ? <p className="text-sm text-accent-text">Saved.</p> : null}
          <button className="fx-btn fx-btn-primary w-fit">Save Discord</button>
        </form>
        <form action={register}>
          <button className="fx-btn fx-btn-outline">Register commands</button>
        </form>
        {registered.error ? <p className="text-sm text-danger">{registered.error}</p> : null}
        {registered.notice ? (
          <p className="text-sm text-accent-text">Commands registered. Customers can add the app with the link below.</p>
        ) : null}
        {install ? (
          <div>
            <p className="fx-label">Add to Discord</p>
            <CopyUrl value={install} label="Copy Discord install link" />
          </div>
        ) : null}
      </div>
    </section>
  );
}
