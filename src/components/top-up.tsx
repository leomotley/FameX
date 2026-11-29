"use client";

import { createContext, useContext, useState } from "react";
import { X } from "lucide-react";
import { FundForm } from "./fund-form";

type Method = { id: string; name: string; instructions: string; provider?: string; minPence: number; maxPence: number; feeFixedPence: number; feeVariableBps: number };

type TopUpValue = { open: (amount?: string) => void };

const TopUpContext = createContext<TopUpValue | null>(null);

export function useTopUp() {
  return useContext(TopUpContext);
}

export function TopUpProvider({
  methods,
  labels,
  errors,
  balancePence,
  children,
}: {
  methods: Method[];
  labels: { amount: string; reference: string; referenceHelp: string; submit: string; sent: string; min: string; max: string };
  errors: Record<string, string>;
  balancePence: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState<string | undefined>();
  return (
    <TopUpContext.Provider value={{ open: (next) => { setAmount(next); setOpen(true); } }}>
      {children}
      {open ? (
        <div className="fx-overlay fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md" onClick={() => setOpen(false)}>
          <div className="grid w-[min(28rem,100%)] gap-4 rounded-[16px] border border-line bg-surface p-5" role="dialog" aria-modal="true" aria-labelledby="topup-title" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h2 id="topup-title" className="text-base font-semibold">
                Add funds
              </h2>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            {methods.length === 0 ? (
              <p className="text-sm text-ink-muted">No payment method is available yet.</p>
            ) : (
              <FundForm key={amount ?? "open"} methods={methods} labels={labels} errors={errors} balancePence={balancePence} defaultAmount={amount} />
            )}
          </div>
        </div>
      ) : null}
    </TopUpContext.Provider>
  );
}
