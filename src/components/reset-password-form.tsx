"use client";

import Link from "next/link";
import { useActionState } from "react";
import { completePasswordResetAction, type AuthState } from "@/lib/actions/auth";

const errors: Record<string, string> = {
  invalid: "Check the details and try again.",
  match: "Those passwords do not match.",
  email: "That email does not match this reset link.",
  link: "This reset link is invalid or has expired.",
  rate: "Too many attempts. Try again later.",
};

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(completePasswordResetAction, {} as AuthState);

  if (state.notice === "reset") {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-ink-muted">Your password is updated. You can sign in with it now.</p>
        <p>
          <Link href="/sign-in" className="fx-btn fx-btn-primary">
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <label className="fx-field">
        <span className="fx-label">Email</span>
        <input className="fx-input" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="fx-field">
        <span className="fx-label">New password</span>
        <input className="fx-input" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <label className="fx-field">
        <span className="fx-label">Confirm password</span>
        <input className="fx-input" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      {state.error ? <p className="text-sm text-danger">{errors[state.error] ?? errors.invalid}</p> : null}
      <button className="fx-btn fx-btn-primary w-fit" disabled={pending}>
        Set new password
      </button>
    </form>
  );
}
