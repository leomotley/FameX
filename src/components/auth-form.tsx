"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useFormTone } from "./claim-fx";
import { Field, TextInput } from "./ui/field";
import type { AuthState } from "@/lib/actions/auth";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="fx-btn fx-btn-primary w-full" disabled={pending}>
      {pending ? "…" : label}
    </button>
  );
}

export function AuthForm({
  action,
  submit,
  fields,
  labels,
  passwordHelp,
  errors,
  passwordAutoComplete,
  minPassword = 8,
  codeHelp,
  verifyLabel,
  nextPath,
  twoFactor = false,
  placeholders,
  passwordAside,
}: {
  action: (state: AuthState, formData: FormData) => Promise<AuthState>;
  submit: string;
  fields: Array<"name" | "email" | "password">;
  labels: { name: string; email: string; password: string; code: string };
  passwordHelp?: string;
  errors: Record<string, string>;
  passwordAutoComplete: "current-password" | "new-password";
  minPassword?: number;
  codeHelp?: string;
  verifyLabel?: string;
  nextPath?: string;
  twoFactor?: boolean;
  placeholders?: Partial<Record<"name" | "email" | "password", string>>;
  passwordAside?: React.ReactNode;
}) {
  const [state, formAction] = useActionState(action, {} as AuthState);
  useFormTone(state.error);
  const invalid = Boolean(state.error);
  return (
    <form action={formAction} className="relative grid gap-4">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
      {/* Honeypot — leave empty. Hidden from assistive tech and sighted users. */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label>
          Company website
          <input type="text" name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {fields.includes("name") ? (
        <Field label={labels.name}>
          <TextInput name="name" autoComplete="name" required invalid={state.error === "invalid"} aria-invalid={state.error === "invalid"} />
        </Field>
      ) : null}
      {fields.includes("email") && !state.twoFactor ? (
        <Field label={labels.email}>
          <TextInput name="email" type="email" autoComplete="email" placeholder={placeholders?.email} required invalid={invalid && !state.twoFactor} aria-invalid={invalid && !state.twoFactor} />
        </Field>
      ) : null}
      {fields.includes("password") && !state.twoFactor ? (
        <label className="fx-field">
          <span className="flex items-center justify-between gap-3">
            <span className="fx-label">{labels.password}</span>
            {passwordAside}
          </span>
          <TextInput name="password" type="password" autoComplete={passwordAutoComplete} placeholder={placeholders?.password ?? passwordHelp} required minLength={passwordAutoComplete === "new-password" ? minPassword : undefined} invalid={invalid && !state.twoFactor} aria-invalid={invalid && !state.twoFactor} />
        </label>
      ) : null}
      {twoFactor && state.twoFactor ? (
        <Field label={labels.code} hint={codeHelp}>
          <TextInput name="code" inputMode="numeric" autoComplete="one-time-code" required invalid={invalid} aria-invalid={invalid} />
        </Field>
      ) : null}
      {state.error === "legacy" ? (
        <p className="text-sm text-danger">
          This account is from the old FameX site. Open a ticket in{" "}
          <a href="https://discord.gg/famex" className="underline underline-offset-2" target="_blank" rel="noreferrer">
            Discord support
          </a>{" "}
          so we can help you back in. Or create an account again with the same email to set a new password.
        </p>
      ) : state.error ? (
        <p className="text-sm text-danger">{errors[state.error] ?? errors.invalid}</p>
      ) : null}
      <Submit label={state.twoFactor ? verifyLabel ?? submit : submit} />
    </form>
  );
}
