import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/auth-form";
import { AuthStage } from "@/components/auth-stage";
import { PublicFrame } from "@/components/public-frame";
import { signUpAction } from "@/lib/actions/auth";
import { getOptionalUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export default async function SignUpPage() {
  if (await getOptionalUser()) redirect("/dashboard");
  const [t, errors, legal, settings] = await Promise.all([getTranslations("auth"), getTranslations("errors"), getTranslations("legal"), getSettings()]);
  return (
    <PublicFrame>
      <AuthStage>
        <h1 className="font-display text-[40px] font-bold leading-none tracking-[-0.04em]">{t("signUpTitle")}</h1>
        {settings.registrationOpen && !settings.maintenance ? (
          <div className="mt-8">
            <AuthForm
              action={signUpAction}
              submit={t("submitSignUp")}
              fields={["email", "password"]}
              labels={{ name: t("name"), email: t("email"), password: t("password"), code: t("code") }}
              placeholders={{ email: "you@example.com", password: "At least 8 characters" }}
              errors={{ credentials: errors("credentials"), rate: errors("rate"), invalid: errors("invalid"), closed: errors("closed"), taken: errors("taken") }}
              passwordAutoComplete="new-password"
            />
          </div>
        ) : (
          <p className="mt-6 text-ink-muted">{t("closed")}</p>
        )}
        <p className="mt-4 text-sm text-ink-muted">
          {t("agree")}{" "}
          <Link href="/terms" className="fx-text-link">
            {legal("terms")}
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="fx-text-link">
            {t("privacyPolicy")}
          </Link>
          .
        </p>
        <p className="mt-4 text-sm text-ink-muted">
          {t("hasAccount")}{" "}
          <Link href="/sign-in" className="fx-text-link">
            {t("submitSignIn")}
          </Link>
        </p>
      </AuthStage>
    </PublicFrame>
  );
}
