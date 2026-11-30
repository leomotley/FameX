"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { acknowledgeLoyaltyAction } from "@/lib/actions/loyalty";
import { type LoyaltySnapshot } from "@/lib/loyalty-levels";
import { formatPence } from "@/lib/format";
import { ThemeIcon } from "./theme-icon";
import { useTopUp } from "./top-up";

export { LoyaltyProvider, useLoyalty } from "./loyalty-context";

export function LevelUp({ level }: { level: LoyaltySnapshot["celebrate"] }) {
  const [open, setOpen] = useState(Boolean(level));
  if (!level || !open) return null;
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
      <form action={acknowledgeLoyaltyAction} className="fx-level grid w-[min(26rem,100%)] justify-items-center gap-4 rounded-[20px] border border-line bg-bg p-6 text-center shadow-2xl" style={{ ["--level" as string]: level.color, ["--level-light" as string]: level.colorLight, ["--level-text-light" as string]: level.colorTextLight }}>
        <span className="grid size-20 place-items-center rounded-[22px] bg-[var(--level-fill)]">
          <ThemeIcon dark={level.icon} light={level.iconLight} size={48} />
        </span>
        <div>
          <p className="text-sm text-ink-muted">New level</p>
          <h2 className="mt-1 font-display text-4xl font-bold tracking-[-0.04em] text-[var(--level-ink)]">{level.name}</h2>
          <p className="mt-3 text-sm text-ink-muted">{level.summary}</p>
        </div>
        <div className="mt-2 flex w-full gap-2">
          <button type="submit" className="fx-btn fx-btn-outline flex-1" onClick={() => setOpen(false)}>
            Close
          </button>
          <button type="submit" name="next" value="benefits" className="fx-btn fx-btn-primary flex-1">
            See your benefits
          </button>
        </div>
      </form>
    </div>
  );
}

export function LoyaltyCard({ loyalty, balancePence, discordLinked }: { loyalty: LoyaltySnapshot; balancePence: number; discordLinked: boolean }) {
  const topUp = useTopUp();
  const next = loyalty.next;
  const remaining = next ? Math.max(0, next.minPence - loyalty.pence) : 0;
  return (
    <article id="loyalty" className="fx-level rounded-[16px] border border-line bg-surface p-5" style={{ ["--level" as string]: loyalty.color, ["--level-light" as string]: loyalty.colorLight, ["--level-text-light" as string]: loyalty.colorTextLight }}>
      <div className="flex items-start justify-between gap-4">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-[var(--level-fill)]">
            {loyalty.icon ? <ThemeIcon dark={loyalty.icon} light={loyalty.iconLight} size={28} /> : <span className="size-3 rounded-full bg-[var(--level-ink)]" />}
          </span>
          <span className="min-w-0">
            <span className="block font-display text-2xl font-bold tracking-[-0.03em] text-[var(--level-ink)]">{loyalty.name}</span>
            <span className="block text-sm text-ink-muted">{loyalty.staff ? `Legend benefits · ${formatPence(loyalty.pence)} topped up` : `${formatPence(loyalty.pence)} topped up`}</span>
          </span>
        </span>
        <span className="text-right">
          <span className="block font-display text-3xl font-bold tracking-[-0.04em]">{formatPence(balancePence)}</span>
          {next ? <span className="block text-xs text-ink-muted">to {next.name}</span> : <span className="block text-xs text-ink-muted">Top level</span>}
        </span>
      </div>
      <div className="mt-4">
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-[var(--level-ink)]" style={{ width: `${Math.round(loyalty.progress * 100)}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-xs text-ink-muted">
          <span>{formatPence(loyalty.barFrom)}</span>
          <span>{next && next.minPence <= 1 ? "Any top-up" : formatPence(loyalty.barTo)}</span>
        </div>
      </div>
      {loyalty.helper && !loyalty.staff ? <p className="mt-4 text-sm text-ink-muted">Helper adds 6% off every order and x2 daily rewards when that is higher than your level.</p> : null}
      {loyalty.boost && !loyalty.staff && !loyalty.helper ? <p className="mt-4 text-sm text-ink-muted">Server Boost adds 4% off every order and x1.5 daily rewards when that is higher than your level.</p> : null}
      {loyalty.staff && loyalty.perks.length > 0 ? (
        <div className="mt-4 rounded-[14px] border border-line p-4">
          <p className="text-sm font-medium">Legend benefits</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {loyalty.perks.map((perk) => (
              <li key={perk} className="flex items-center gap-2 text-sm text-ink-muted">
                <Check size={14} strokeWidth={2.5} className="text-[var(--level-text)]" />
                {perk}
              </li>
            ))}
          </ul>
        </div>
      ) : next && next.perks.length > 0 ? (
        <div className="mt-4 rounded-[14px] border border-line p-4">
          <p className="text-sm font-medium">At {next.name} you unlock</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {next.perks.map((perk) => (
              <li key={perk} className="flex items-center gap-2 text-sm text-ink-muted">
                <Check size={14} strokeWidth={2.5} className="text-[var(--level-text)]" />
                {perk}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="mt-4 flex items-center justify-between gap-2">
        {loyalty.levels.map((level) => (
          <span key={level.id} className="fx-level grid flex-1 justify-items-center gap-1 text-center" style={{ opacity: level.current ? 1 : 0.45, ["--level" as string]: level.color, ["--level-light" as string]: level.colorLight, ["--level-text-light" as string]: level.colorTextLight }}>
            <span className="grid size-9 place-items-center rounded-[12px] border border-transparent" style={{ borderColor: level.current ? "var(--level-ink)" : "transparent", background: level.current ? "var(--level-fill)" : "transparent" }}>
              <ThemeIcon dark={level.icon} light={level.iconLight} size={18} />
            </span>
            <span className="text-[10px] leading-tight" style={{ color: level.current ? "var(--level-text)" : undefined }}>
              {level.name}
            </span>
          </span>
        ))}
      </div>
      {topUp ? (
        <button type="button" className="fx-btn fx-btn-primary mt-4 w-full" onClick={() => topUp.open(remaining > 1 ? (remaining / 100).toFixed(2) : undefined)}>
          Add funds
        </button>
      ) : null}
      {discordLinked ? null : <p className="mt-3 text-center text-xs text-ink-muted">Connect Discord on this page to receive the {loyalty.name} role.</p>}
    </article>
  );
}
