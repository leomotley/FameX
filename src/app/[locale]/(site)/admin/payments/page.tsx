import { Check, X } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { MethodForm } from "@/components/admin/method-form";
import { avatarFor } from "@/lib/avatars";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { RowActions } from "@/components/admin/row-actions";
import { decideTopUpAction } from "@/lib/actions/funds";
import { syncPendingPaypalTopUps } from "@/lib/paypal-sync";
import { PAGE_SIZE, listState } from "@/lib/admin-list";
import { formatDate, formatPence } from "@/lib/format";
import { prisma } from "@/lib/db";

const sorts = [
  { value: "createdAt", label: "Date" },
  { value: "amountPence", label: "Amount" },
];

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string }>;
}) {
  await syncPendingPaypalTopUps();
  const state = listState(await searchParams, "createdAt");
  const sort = sorts.some((item) => item.value === state.sort) ? state.sort : "createdAt";
  const status = ["", "pending", "approved", "rejected"].includes(state.filter) ? state.filter : "pending";
  const where = {
    ...(status ? { status } : {}),
    ...(state.q ? { OR: [{ reference: { contains: state.q } }, { user: { email: { contains: state.q } } }] } : {}),
  };
  const [methods, topUps, total, t] = await Promise.all([
    prisma.paymentMethod.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.topUp.findMany({
      where,
      orderBy: { [sort]: state.dir },
      skip: (state.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: true, method: true },
    }),
    prisma.topUp.count({ where }),
    getTranslations("admin"),
  ]);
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
      <h1 className="h1">{t("pendingTopups")}</h1>
      <ListToolbar
        path="/admin/payments"
        state={{ ...state, sort, filter: status }}
        total={total}
        sorts={sorts}
        filters={[
          { value: "pending", label: "Waiting" },
          { value: "approved", label: "Approved" },
          { value: "rejected", label: "Rejected" },
          { value: "", label: "All" },
        ]}
        searchLabel={t("search")}
      />
      {topUps.length === 0 ? <p className="mt-6 text-ink-muted">{t("emptyTopups")}</p> : null}
      <div className="mt-4 grid gap-2">
        {topUps.map((topUp) => (
          <RowActions
            key={topUp.id}
            href={`/admin/payments/${topUp.id}`}
            label={`Actions for ${topUp.reference}`}
            items={
              topUp.status === "pending" && topUp.method.provider !== "paypal"
                ? [
                    { label: "Approve", icon: <Check size={16} strokeWidth={1.5} />, action: decideTopUpAction, fields: { id: topUp.id, decision: "approve" } },
                    { label: "Reject", icon: <X size={16} strokeWidth={1.5} />, action: decideTopUpAction, fields: { id: topUp.id, decision: "reject" }, confirm: true, danger: true },
                  ]
                : []
            }
          >
            <p className="flex items-center gap-2">
              <img src={topUp.user.image || avatarFor(topUp.user.id)} alt="" className="size-8 rounded-lg" />
              <span>
              {topUp.user.email} · {topUp.method.name} · <span className="figure">{formatPence(topUp.amountPence)}</span>
              {topUp.feePence > 0 ? <span className="text-ink-muted"> · pay {formatPence(topUp.amountPence + topUp.feePence)}</span> : null}
              </span>
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {topUp.reference} · {formatDate(topUp.createdAt)} · {topUp.method.provider === "paypal" && topUp.status === "pending" ? "waiting for PayPal" : topUp.status}
            </p>
          </RowActions>
        ))}
      </div>
      <h2 className="h2 mt-12">{t("addMethod")}</h2>
      <MethodForm t={labels} />
      <div className="mt-6 grid gap-4">
        {methods.map((method) => (
          <MethodForm
            key={method.id}
            t={labels}
            method={{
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
            }}
          />
        ))}
      </div>
    </section>
  );
}

