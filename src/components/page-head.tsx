"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { formatPence } from "@/lib/format";
import { useTopUp } from "./top-up";

export function PageHead({ title, balancePence }: { title: string; balancePence?: number }) {
  const topUp = useTopUp();
  const chip = "inline-flex shrink-0 items-center gap-2 rounded-full border border-line-strong bg-surface py-1 pl-3 pr-1 text-sm text-ink";
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <h1 className="h1 min-w-0 [overflow-wrap:anywhere]">{title}</h1>
      {balancePence == null ? null : topUp ? (
        <button type="button" className={chip} onClick={() => topUp.open()}>
          <span className="font-medium tabular-nums">{formatPence(balancePence)}</span>
          <span className="grid size-7 place-items-center rounded-full bg-accent text-accent-ink">
            <Plus size={14} strokeWidth={2.5} aria-hidden />
          </span>
        </button>
      ) : (
        <Link href="/funds" className={chip}>
          <span className="font-medium tabular-nums">{formatPence(balancePence)}</span>
          <span className="grid size-7 place-items-center rounded-full bg-accent text-accent-ink">
            <Plus size={14} strokeWidth={2.5} aria-hidden />
          </span>
        </Link>
      )}
    </div>
  );
}
