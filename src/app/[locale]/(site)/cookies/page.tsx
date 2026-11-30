import { getTranslations } from "next-intl/server";
import { PolicyBody } from "@/components/policy";
import { PublicFrame } from "@/components/public-frame";
import { cookiePolicy } from "@/lib/policies";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: "Cookies",
  description: "The cookies and browser storage FameX uses, and how to refuse them.",
};

export default async function CookiesPage() {
  const [settings, t] = await Promise.all([getSettings(), getTranslations("legal")]);
  const contact = settings.supportEmail
    ? `Questions about cookies: ${settings.supportEmail}.`
    : "Questions about cookies: open a ticket from your account.";
  return (
    <PublicFrame>
      <section className="fx-frame px-6 py-12 md:py-16">
        <h1 className="h1">{t("cookies")}</h1>
        <PolicyBody sections={cookiePolicy} contact={contact} />
      </section>
    </PublicFrame>
  );
}
