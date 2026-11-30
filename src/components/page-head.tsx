"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { formatPence } from "@/lib/format";
import { useLoyalty } from "./loyalty-context";
import { ThemeIcon } from "./theme-icon";
import { useTopUp } from "./top-up";

export function PageHead({ title, balancePence }: { title: string; balancePence?: number }) {
  const topUp = useTopUp();
  const loyalty = useLoyalty();
  const chip = "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-line-strong bg-surface pl-3 pr-1 text-sm text-ink";
  const balance = balancePence == null ? null : topUp ? (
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
      );
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <h1 className="h1 min-w-0 [overflow-wrap:anywhere]">{title}</h1>
      <span className="flex shrink-0 items-center gap-2">
        {loyalty ? (
          <Link
            href="/account?tab=loyalty"
            className="fx-level inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 text-sm font-medium"
            style={{
              ["--level" as string]: loyalty.badgeColor,
              ["--level-light" as string]: loyalty.badgeColorLight,
              ["--level-text-light" as string]: loyalty.badgeColorTextLight,
              color: "var(--level-text)",
            }}
          >
            {loyalty.badgeIcon ? <ThemeIcon dark={loyalty.badgeIcon} light={loyalty.badgeIconLight} size={16} /> : null}
            {loyalty.badgeName}
          </Link>
        ) : null}
        {balance}
      </span>
    </div>
  );
}
