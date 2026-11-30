import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { MethodsBoard } from "@/components/admin/methods-board";
import { PageHeader } from "@/components/admin/page-header";
import { prisma } from "@/lib/db";

export default async function PaymentMethodsPage() {
  const [methods, t] = await Promise.all([prisma.paymentMethod.findMany({ orderBy: { sortOrder: "asc" } }), getTranslations("admin")]);
  const labels = {
    name: t("methodName"),
    instructions: t("instructions"),
    feeHelp: t("feeHelp"),
    minimum: t("minimum"),
    maximum: t("maximum"),
    fixedFee: t("fixedFee"),
    variableFee: t("variableFee"),
    sort: t("sort"),
    methodOn: t("methodOn"),
    save: t("save"),
    add: t("addMethod"),
  };
  return (
    <section>
      <Link href="/admin/payments" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft size={16} strokeWidth={1.5} />
        Payments
      </Link>
      <div className="mt-4">
        <PageHeader title="Payment methods" count={methods.length} />
      </div>
      <MethodsBoard
        labels={labels}
        methods={methods.map((method) => ({
          id: method.id,
          name: method.name,
          instructions: method.instructions,
          min: (method.minPence / 100).toFixed(2),
          max: (method.maxPence / 100).toFixed(2),
          fixed: (method.feeFixedPence / 100).toFixed(2),
          variable: (method.feeVariableBps / 100).toFixed(2),
          sort: method.sortOrder,
          enabled: method.enabled,
          provider: method.provider,
          clientId: method.clientId,
          secretSet: Boolean(method.clientSecret),
          sandbox: method.sandbox,
          minPence: method.minPence,
          maxPence: method.maxPence,
          feeFixedPence: method.feeFixedPence,
          feeVariableBps: method.feeVariableBps,
        }))}
      />
    </section>
  );
}
