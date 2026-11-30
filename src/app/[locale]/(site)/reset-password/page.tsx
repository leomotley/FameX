import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthStage } from "@/components/auth-stage";
import { PublicFrame } from "@/components/public-frame";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { getOptionalUser } from "@/lib/session";

export const metadata = { title: "Reset password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  if (await getOptionalUser()) redirect("/dashboard");
  const { token } = await searchParams;
  const value = String(token ?? "").trim();

  return (
    <PublicFrame>
      <AuthStage>
        <h1 className="font-display text-[40px] font-bold leading-none tracking-[-0.04em]">Reset password</h1>
        {value ? (
          <>
            <p className="mt-6 text-sm text-ink-muted">Enter the email for this account and choose a new password. The email must match the reset link.</p>
            <div className="mt-6">
              <ResetPasswordForm token={value} />
            </div>
          </>
        ) : (
          <p className="mt-6 text-sm text-ink-muted">This reset link is missing. Ask support for a new one.</p>
        )}
        <p className="mt-6 text-sm text-ink-muted">
          <Link href="/sign-in" className="fx-text-link">
            Sign in
          </Link>
        </p>
      </AuthStage>
    </PublicFrame>
  );
}
