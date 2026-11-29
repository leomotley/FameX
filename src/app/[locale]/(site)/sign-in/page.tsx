import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/auth-form";
import { AuthStage } from "@/components/auth-stage";
import { PublicFrame } from "@/components/public-frame";
import { signInAction } from "@/lib/actions/auth";
import { getOptionalUser } from "@/lib/session";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const nextPath = (await searchParams).next;
  const safe = nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "";
  if (await getOptionalUser()) redirect(safe || "/dashboard");
  const [t, errors] = await Promise.all([getTranslations("auth"), getTranslations("errors")]);
  return (
    <PublicFrame>
      <AuthStage>
        <h1 className="font-display text-[40px] font-bold leading-none tracking-[-0.04em]">{t("signInTitle")}</h1>
        <div className="mt-8">
          <AuthForm
            action={signInAction}
            submit={t("submitSignIn")}
            fields={["email", "password"]}
            labels={{ name: t("name"), email: t("email"), password: t("password"), code: t("code") }}
            placeholders={{ email: "you@example.com" }}
            passwordAside={
              <Link href="/forgot" className="text-sm text-ink-muted">
                {t("forgot")}
              </Link>
            }
            errors={{ credentials: errors("credentials"), rate: errors("rate"), invalid: errors("invalid"), closed: errors("closed"), taken: errors("taken") }}
            passwordAutoComplete="current-password"
            codeHelp={t("codeHelp")}
            verifyLabel={t("verify")}
            nextPath={safe}
            twoFactor
          />
        </div>
        <p className="mt-6 text-sm text-ink-muted">
          {t("noAccount")}{" "}
          <Link href="/sign-up" className="fx-text-link">
            {t("submitSignUp")}
          </Link>
        </p>
      </AuthStage>
    </PublicFrame>
  );
}
