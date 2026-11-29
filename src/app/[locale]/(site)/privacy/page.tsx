import { getTranslations } from "next-intl/server";
import { PolicyBody } from "@/components/policy";
import { PublicFrame } from "@/components/public-frame";
import { privacy } from "@/lib/policies";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: "Privacy",
  description: "How FameX uses personal information under the UK GDPR, the EU GDPR, and US state privacy laws.",
};

export default async function PrivacyPage() {
  const [settings, t] = await Promise.all([getSettings(), getTranslations("legal")]);
  const contact = settings.supportEmail
    ? `Privacy requests: ${settings.supportEmail}.`
    : "Privacy requests: open a ticket from your account.";
  return (
    <PublicFrame>
      <article className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="h1">{t("privacy")}</h1>
        <PolicyBody sections={privacy} contact={contact} />
      </article>
    </PublicFrame>
  );
}
