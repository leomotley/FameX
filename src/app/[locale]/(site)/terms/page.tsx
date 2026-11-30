import { getTranslations } from "next-intl/server";
import { PolicyBody } from "@/components/policy";
import { PublicFrame } from "@/components/public-frame";
import { terms } from "@/lib/policies";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: "Terms",
  description: "The contract for using FameX, including orders, platform risk, liability, and what happens if the business is sold or closed.",
};

export default async function TermsPage() {
  const [settings, t] = await Promise.all([getSettings(), getTranslations("legal")]);
  const contact = settings.supportEmail
    ? `Questions about these terms: ${settings.supportEmail}.`
    : "Questions about these terms: open a ticket from your account.";
  return (
    <PublicFrame>
      <section className="fx-frame px-6 py-12 md:py-16">
        <h1 className="h1">{t("terms")}</h1>
        <PolicyBody sections={terms} contact={contact} />
      </section>
    </PublicFrame>
  );
}
