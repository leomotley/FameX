"use client";

import { createContext, useContext } from "react";
import { FxImg } from "./fx-img";
import { articleFor, type LoyaltySnapshot } from "@/lib/loyalty-levels";
import { formatPence } from "@/lib/format";

const LoyaltyContext = createContext<LoyaltySnapshot | null>(null);

export function LoyaltyProvider({ value, children }: { value: LoyaltySnapshot; children: React.ReactNode }) {
  return <LoyaltyContext.Provider value={value}>{children}</LoyaltyContext.Provider>;
}

export function useLoyalty() {
  return useContext(LoyaltyContext);
}

export function LoyaltyPrompt() {
  const loyalty = useLoyalty();
  const next = loyalty?.next;
  if (!loyalty || !next) return null;
  const remaining = Math.max(0, next.minPence - loyalty.pence);
  if (remaining <= 0) return null;
  const amount = next.minPence <= 1 ? "any amount" : `${formatPence(remaining)} more`;
  const icon = loyalty.levels.find((level) => level.name === next.name)?.icon ?? loyalty.icon;
  return (
    <div className="flex items-center gap-3 rounded-[14px] border border-line p-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px]" style={{ background: `${loyalty.color}22` }}>
        <FxImg src={icon} alt="" width={22} height={22} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">
          Top up {amount} to become {articleFor(next.name)} {next.name}
        </span>
        <span className="block text-xs text-ink-muted">{next.prompt}</span>
      </span>
    </div>
  );
}
