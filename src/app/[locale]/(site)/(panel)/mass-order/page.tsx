import { getTranslations } from "next-intl/server";
import { MassOrderForm } from "@/components/mass-order-form";
import { PageHead } from "@/components/page-head";
import { requireUser } from "@/lib/session";

export default async function MassOrderPage() {
  const [user, t, errors] = await Promise.all([requireUser(), getTranslations("order"), getTranslations("errors")]);
  return (
    <section>
      <PageHead title={t("massTitle")} balancePence={user.balancePence} />
      <div className="mt-6">
        <MassOrderForm
          labels={{ help: t("massHelp"), example: t("massExample"), preview: t("preview"), place: t("placeAll"), stopped: t("stopped") }}
          errors={{
            invalid: errors("invalid"),
            link: errors("link"),
            quantity: errors("quantity"),
            insufficient: errors("insufficient"),
            unavailable: errors("unavailable"),
            paused: errors("paused"),
            provider: errors("provider"),
            generic: errors("generic"),
          }}
        />
      </div>
    </section>
  );
}
