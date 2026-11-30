import { getTranslations } from "next-intl/server";
import { PolicyBody } from "@/components/policy";
import { PublicFrame } from "@/components/public-frame";
import { acceptableUse } from "@/lib/policies";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: "Acceptable use",
  description: "What you must not do with a FameX account, an order, or the API.",
};

export default async function AcceptableUsePage() {
  const [settings, t] = await Promise.all([getSettings(), getTranslations("legal")]);
  const contact = settings.supportEmail
    ? `Report misuse: ${settings.supportEmail}.`
    : "Report misuse from a support ticket in your account.";
  return (
    <PublicFrame>
      <section className="fx-frame px-6 py-12 md:py-16">
        <h1 className="h1">{t("use")}</h1>
        <PolicyBody sections={acceptableUse} contact={contact} />
      </section>
    </PublicFrame>
  );
}
