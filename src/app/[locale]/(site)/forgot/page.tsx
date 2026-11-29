import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthStage } from "@/components/auth-stage";
import { PublicFrame } from "@/components/public-frame";
import { getOptionalUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Forgot password" };

export default async function ForgotPage() {
  if (await getOptionalUser()) redirect("/dashboard");
  const [t, settings] = await Promise.all([getTranslations("auth"), getSettings()]);
  return (
    <PublicFrame>
      <AuthStage>
        <h1 className="font-display text-[40px] font-bold leading-none tracking-[-0.04em]">{t("forgotTitle")}</h1>
        <p className="mt-6 text-sm text-ink-muted">{t("forgotBody")}</p>
        {settings.supportEmail ? (
          <p className="mt-4">
            <a href={`mailto:${settings.supportEmail}`} className="fx-text-link">
              {settings.supportEmail}
            </a>
          </p>
        ) : null}
        <p className="mt-6 text-sm text-ink-muted">
          <Link href="/sign-in" className="fx-text-link">
            {t("submitSignIn")}
          </Link>
        </p>
      </AuthStage>
    </PublicFrame>
  );
}
