import { getTranslations } from "next-intl/server";
import { OrderForm } from "@/components/order-form";
import { PageHead } from "@/components/page-head";
import { requireUser } from "@/lib/session";
import { loyaltyFor } from "@/lib/loyalty";
import { visibleServices } from "@/lib/services";

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const loyalty = await loyaltyFor(user.id);
  const [services, t, errors] = await Promise.all([visibleServices(loyalty.appliedBps), getTranslations("order"), getTranslations("errors")]);
  return (
    <section>
      <PageHead title={t("title")} balancePence={user.balancePence} />
      <div className="mt-6">
        <OrderForm
          services={services}
          balancePence={user.balancePence}
          discountLabel={loyalty.discountLabel}
          initialServiceId={params.service}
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
