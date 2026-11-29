import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/auth-form";
import { Logo } from "@/components/logo";
import { setupAction } from "@/lib/actions/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if ((await prisma.user.count()) > 0) redirect("/");
  const t = await getTranslations("auth");
  const errors = await getTranslations("errors");
  return (
    <main id="content" className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-8 px-4 py-16">
      <Logo height={40} />
      <div>
        <h1 className="h1">{t("setupTitle")}</h1>
        <p className="mt-3 text-ink-muted">{t("setupBody")}</p>
      </div>
      <AuthForm
        action={setupAction}
        submit={t("submitSetup")}
        fields={["name", "email", "password"]}
        labels={{ name: t("name"), email: t("email"), password: t("password"), code: t("code") }}
        passwordHelp={t("ownerPasswordHelp")}
        minPassword={12}
        codeHelp={t("codeHelp")}
        verifyLabel={t("verify")}
        errors={{ credentials: errors("credentials"), rate: errors("rate"), closed: errors("closed"), invalid: errors("invalid"), taken: errors("taken") }}
        passwordAutoComplete="new-password"
      />
    </main>
  );
}
