"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { changePasswordAction, createApiKeyAction, disableTwoFactorAction, enableTwoFactorAction, type AccountState } from "@/lib/actions/account";
import { useFormTone } from "./claim-fx";
import { FxImg } from "./fx-img";
import { Field, TextInput } from "./ui/field";

export function PasswordForm({ labels, errors, hasPassword }: { labels: { current: string; password: string; submit: string; done: string }; errors: Record<string, string>; hasPassword: boolean }) {
  const [state, action] = useActionState(changePasswordAction, {} as AccountState);
  useFormTone(state.error);
  return (
    <form action={action} className="grid gap-4">
      {hasPassword ? (
        <Field label={labels.current}>
          <TextInput name="current" type="password" autoComplete="current-password" required invalid={Boolean(state.error)} aria-invalid={Boolean(state.error)} />
        </Field>
      ) : null}
      <Field label={labels.password}>
        <TextInput name="password" type="password" autoComplete="new-password" required minLength={8} invalid={state.error === "invalid"} aria-invalid={state.error === "invalid"} />
      </Field>
      {state.error ? <p className="text-sm text-danger">{errors[state.error]}</p> : null}
      {state.notice === "password" ? <p className="text-sm text-accent-text">{labels.done}</p> : null}
      <button className="fx-btn fx-btn-outline w-fit">{labels.submit}</button>
    </form>
  );
}

export function ApiKeyForm({ label, once }: { label: string; once: string }) {
  const [state, action] = useActionState(createApiKeyAction, {} as AccountState);
  return (
    <form action={action} className="grid gap-4">
      {state.apiKey ? (
        <p className="rounded-[16px] border border-line bg-surface p-4">
          <span className="block text-sm text-ink-muted">{once}</span>
          <span className="figure mt-2 block break-all">{state.apiKey}</span>
        </p>
      ) : null}
      <button className="fx-btn fx-btn-outline w-fit">{label}</button>
    </form>
  );
}

export function TwoFactorForm({
  enabled,
  required = false,
  labels,
  errors,
}: {
  enabled: boolean;
  required?: boolean;
  labels: { password: string; turnOn: string; turnOff: string; code: string; confirm: string; backup: string; backupHelp: string; enabled: string; disabled: string };
  errors: Record<string, string>;
}) {
  const [state, enable] = useActionState(enableTwoFactorAction, {} as AccountState);
  const [off, disable] = useActionState(disableTwoFactorAction, {} as AccountState);
  const [setup, setSetup] = useState<{ qr: string; codes: string[] } | null>(null);
  const router = useRouter();
  if (state.totpUri && state.backupCodes && setup?.qr !== state.totpUri) {
    setSetup({ qr: state.totpUri, codes: state.backupCodes });
  }
  useFormTone(state.error || off.error);
  useEffect(() => {
    if (state.notice === "enabled" || off.notice === "disabled") router.refresh();
  }, [off.notice, router, state.notice]);
  if (enabled) {
    if (required) {
      return <p className="text-sm text-accent-text">{labels.enabled} Admin accounts keep this on.</p>;
    }
    return (
      <form action={disable} className="grid gap-4">
        <p className="text-sm text-accent-text">{labels.enabled}</p>
        <Field label={labels.password}>
          <TextInput name="password" type="password" autoComplete="current-password" required invalid={Boolean(off.error)} aria-invalid={Boolean(off.error)} />
        </Field>
        {off.error ? <p className="text-sm text-danger">{errors[off.error]}</p> : null}
        {off.notice === "disabled" ? <p className="text-sm">{labels.disabled}</p> : null}
        <button className="fx-btn fx-btn-outline w-fit">{labels.turnOff}</button>
      </form>
    );
  }
  return (
    <form action={enable} className="grid gap-4">
      {setup ? null : (
        <Field label={labels.password}>
          <TextInput name="password" type="password" autoComplete="current-password" required invalid={Boolean(state.error) && !setup} aria-invalid={Boolean(state.error) && !setup} />
        </Field>
      )}
      {setup ? (
        <>
          <FxImg src={setup.qr} alt="" width={240} height={240} className="rounded-[16px] border border-line" />
          <Field label={labels.code}>
            <TextInput name="code" inputMode="numeric" autoComplete="one-time-code" required invalid={Boolean(state.error)} aria-invalid={Boolean(state.error)} />
          </Field>
          <div>
            <p className="text-sm">{labels.backup}</p>
            <p className="mt-1 text-sm text-ink-muted">{labels.backupHelp}</p>
            <ul className="figure mt-3 grid gap-1">
              {setup.codes.map((code) => (
                <li key={code}>{code}</li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
      {state.error ? <p className="text-sm text-danger">{errors[state.error]}</p> : null}
      {state.notice === "enabled" ? <p className="text-sm text-accent-text">{labels.enabled}</p> : null}
      <button className="fx-btn fx-btn-outline w-fit">{setup ? labels.confirm : labels.turnOn}</button>
    </form>
  );
}
