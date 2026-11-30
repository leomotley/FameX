import { getTranslations } from "next-intl/server";
import { PolicyBody } from "@/components/policy";
import { PublicFrame } from "@/components/public-frame";
import { refunds } from "@/lib/policies";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: "Refunds",
  description: "When a FameX charge returns to your balance, and how cooling-off rights work in the UK, the EEA, and the United States.",
};

export default async function RefundsPage() {
  const [settings, t] = await Promise.all([getSettings(), getTranslations("legal")]);
  const contact = settings.supportEmail
    ? `Refund requests: ${settings.supportEmail}.`
    : "Refund requests: open a ticket from your account.";
  return (
    <PublicFrame>
      <section className="fx-frame px-6 py-12 md:py-16">
        <h1 className="h1">{t("refunds")}</h1>
        <PolicyBody sections={refunds} contact={contact} />
      </section>
    </PublicFrame>
  );
}
