import { getTranslations } from "next-intl/server";
import { ContentForm } from "@/components/settings-forms";
import { getContent, parseFaq } from "@/lib/content";

export default async function ContentPage() {
  const [content, t, legal] = await Promise.all([getContent(), getTranslations("admin"), getTranslations("legal")]);
  const faq = parseFaq(content.faq)
    .map((item) => `${item.q}\n${item.a}`)
    .join("\n\n");
  return (
    <section>
      <h1 className="h1">{t("announcement")}</h1>
      <div className="mt-6">
        <ContentForm
          values={{ announcement: content.announcement, heroTitle: content.heroTitle, heroBody: content.heroBody, faq, terms: content.terms, privacy: content.privacy }}
          labels={{
            announcement: t("announcement"),
            heroTitle: t("heroTitle"),
            heroBody: t("heroBody"),
            faq: t("faq"),
            faqHelp: t("faqHelp"),
            terms: legal("terms"),
            privacy: legal("privacy"),
            save: t("save"),
            saved: t("saved"),
          }}
        />
      </div>
    </section>
  );
}
