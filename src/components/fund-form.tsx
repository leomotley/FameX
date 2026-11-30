"use client";

import { useActionState, useState } from "react";
import { requestTopUpAction, startPaypalAction, type FundState } from "@/lib/actions/funds";
import { formatPence, parsePoundsToPence } from "@/lib/format";
import { depositFeePence } from "@/lib/money";
import { useFormTone } from "./claim-fx";
import { LoyaltyPrompt } from "./loyalty-context";
import { Field, TextInput } from "./ui/field";

export function FundForm({
  methods,
  labels,
  errors,
  defaultAmount,
  balancePence = 0,
}: {
  methods: { id: string; name: string; instructions: string; provider?: string; minPence: number; maxPence: number; feeFixedPence: number; feeVariableBps: number }[];
  labels: { amount: string; reference: string; referenceHelp: string; submit: string; sent: string; min: string; max: string };
  errors: Record<string, string>;
  defaultAmount?: string;
  balancePence?: number;
}) {
  const [state, action] = useActionState(requestTopUpAction, {} as FundState);
  const [paypalState, paypalAction] = useActionState(startPaypalAction, {} as FundState);
  const [methodId, setMethodId] = useState(methods[0]?.id ?? "");
  const [amount, setAmount] = useState(defaultAmount ?? "");
  const method = methods.find((item) => item.id === methodId) ?? methods[0];
  const active = method?.provider === "paypal" ? paypalState : state;
  useFormTone(active.error === "paypal" ? active.notice : active.error);
  if (!method) return null;
  const deposit = parsePoundsToPence(amount);
  const fee = deposit == null ? 0 : depositFeePence(deposit, method.feeFixedPence, method.feeVariableBps);
  const amountError = active.error === "amount" || active.error === "invalid";
  const referenceError = active.error === "reference" || active.error === "invalid";
  const chips = [500, 1000, 2000, 5000, 10000].filter((value) => value >= method.minPence && value <= method.maxPence);
  return (
    <form action={method.provider === "paypal" ? paypalAction : action} className="grid gap-4">
      <LoyaltyPrompt />
      <div className="grid gap-2">
        {methods.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === method.id}
            className={`fx-well flex items-center justify-between rounded-[12px] border px-4 py-3 text-left ${item.id === method.id ? "border-2 border-accent" : "border-line-strong"}`}
            onClick={() => setMethodId(item.id)}
          >
            <span className="font-medium">{item.name}</span>
            <span className="text-sm text-ink-muted">
              {formatPence(item.minPence)} – {formatPence(item.maxPence)}
            </span>
          </button>
        ))}
      </div>
      <input type="hidden" name="methodId" value={method.id} />
      {method.instructions && method.provider !== "paypal" ? <p className="plain-text text-sm text-ink-muted">{method.instructions}</p> : null}
      <div>
        <p className="fx-label">{labels.amount}</p>
        {chips.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {chips.map((value) => {
              const selected = deposit === value;
              return (
                <button key={value} type="button" className={`h-9 rounded-full border px-3 text-sm ${selected ? "border-accent bg-accent font-medium text-accent-ink" : "fx-well border-line-strong"}`} onClick={() => setAmount((value / 100).toFixed(2))}>
                  {formatPence(value)}
                </button>
              );
            })}
          </div>
        ) : null}
        <label className="relative mt-3 block">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted">£</span>
          <TextInput className="fx-well" name="amount" inputMode="decimal" required placeholder="20.00" value={amount} onChange={(event) => setAmount(event.target.value)} invalid={amountError} aria-invalid={amountError} style={{ paddingLeft: 28 }} />
        </label>
        {amountError ? <p className="mt-2 text-sm text-danger">{errors.amount}</p> : deposit != null && fee > 0 ? <p className="mt-2 text-sm text-ink-muted">Fee {formatPence(fee)}</p> : null}
      </div>
      {method.provider === "paypal" ? null : (
        <Field label={labels.reference} error={referenceError ? errors.reference : undefined}>
          <TextInput className="fx-well" name="reference" required placeholder="From your payment" invalid={referenceError} aria-invalid={referenceError} />
        </Field>
      )}
      {deposit != null ? (
        <p className="text-sm text-ink-muted">
          Balance after top-up <span className="font-semibold text-ink">{pounds(balancePence + deposit)}</span>
        </p>
      ) : null}
      {active.error === "paypal" && active.notice ? <p className="text-sm text-danger">{active.notice}</p> : null}
      {state.notice && method.provider !== "paypal" ? <p className="text-sm text-accent-text">{labels.sent}</p> : null}
      <button className="fx-btn fx-btn-primary w-full">{method.provider === "paypal" ? "Pay with PayPal" : deposit != null && fee > 0 ? `Pay ${formatPence(deposit + fee)}` : labels.submit}</button>
    </form>
  );
}

function pounds(pence: number) {
  const negative = pence < 0;
  const abs = Math.abs(pence);
  const whole = Math.trunc(abs / 100).toLocaleString("en-GB");
  return `${negative ? "−" : ""}£${whole}.${String(abs % 100).padStart(2, "0")}`;
}
