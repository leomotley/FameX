import { Check } from "lucide-react";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { FundForm } from "@/components/fund-form";
import { PageHead } from "@/components/page-head";
import { prisma } from "@/lib/db";
import { enabledPaymentMethods } from "@/lib/payment-methods";
import { syncPendingPaypalTopUps } from "@/lib/paypal-sync";
import { requireUser } from "@/lib/session";

export default async function FundsPage({ searchParams }: { searchParams: Promise<{ amount?: string }> }) {
  const user = await requireUser();
  after(() => syncPendingPaypalTopUps(user.id));
  const amount = (await searchParams).amount;
  const [methods, topUps, t] = await Promise.all([
    enabledPaymentMethods(),
    prisma.topUp.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20, include: { method: true } }),
    getTranslations("funds"),
  ]);
  const errors = await getTranslations("errors");
  return (
    <section>
      <PageHead title={t("title")} balancePence={user.balancePence} />
      <div className="mt-6 grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,32rem)_minmax(0,24rem)]">
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <h2 className="hidden text-sm font-medium lg:block">{t("title")}</h2>
          <div className="lg:mt-4">
            {methods.length === 0 ? (
              <p className="text-ink-muted">{t("empty")}</p>
            ) : (
              <FundForm
                balancePence={user.balancePence}
                methods={methods.map((method) => ({ id: method.id, name: method.name, instructions: method.instructions, provider: method.provider, minPence: method.minPence, maxPence: method.maxPence, feeFixedPence: method.feeFixedPence, feeVariableBps: method.feeVariableBps }))}
                labels={{ amount: t("amount"), reference: t("reference"), referenceHelp: t("referenceHelp"), submit: t("submit"), sent: t("sent"), min: t("min", { amount: "" }), max: t("max", { amount: "" }) }}
                errors={{ amount: errors("amount"), reference: errors("reference"), invalid: errors("invalid"), paused: errors("paused") }}
                defaultAmount={amount && /^\d+(\.\d{1,2})?$/.test(amount) ? amount : "20.00"}
              />
            )}
          </div>
        </article>
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium">Your top-ups</h2>
          <div className="mt-2">
            {topUps.map((topUp) => (
              <div key={topUp.id} className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
                <span className="text-sm text-ink-muted">{when(topUp.createdAt)}</span>
                <span className="flex items-center gap-3 text-sm">
                  <span className="tabular-nums">{groupedPounds(topUp.amountPence)}</span>
                  <span className={topUp.status === "rejected" ? "text-danger" : "inline-flex items-center gap-1 text-ink-muted"}>
                    {topUp.status === "approved" ? <Check size={14} strokeWidth={1.5} /> : null}
                    {topUp.status === "approved" ? t("approved") : topUp.status === "rejected" ? t("rejected") : t("pending")}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}

function groupedPounds(pence: number) {
  const negative = pence < 0;
  const abs = Math.abs(pence);
  const whole = Math.trunc(abs / 100).toLocaleString("en-GB");
  return `${negative ? "−" : ""}£${whole}.${String(abs % 100).padStart(2, "0")}`;
}

function when(date: Date) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(date);
}
