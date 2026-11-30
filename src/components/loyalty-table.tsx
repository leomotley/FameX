import { Check } from "lucide-react";
import { formatPence } from "@/lib/format";
import { LOYALTY_LEVELS } from "@/lib/loyalty-levels";
import { ThemeIcon } from "./theme-icon";

function Cell({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <td className="px-3 py-3 text-center text-sm" style={color ? { color } : undefined}>
      {children}
    </td>
  );
}

function Tick({ on, color }: { on: boolean; color: string }) {
  if (!on) return <span className="text-ink-muted">-</span>;
  return <Check size={16} strokeWidth={2.5} className="mx-auto" style={{ color }} />;
}

function rewardLabel(milli: number) {
  const value = milli / 1000;
  return `x${Number.isInteger(value) ? value : value}`;
}

function percent(bps: number) {
  if (bps <= 0) return "-";
  const value = bps / 100;
  return `${Number.isInteger(value) ? value : value}%`;
}

export function LoyaltyTable({ currentId }: { currentId: string }) {
  const rows: { label: string; cells: (level: (typeof LOYALTY_LEVELS)[number]) => React.ReactNode }[] = [
    { label: "Discount on every order", cells: (level) => percent(level.discountBps) },
    { label: "Daily reward multiplier", cells: (level) => rewardLabel(level.rewardMilli) },
    { label: "Discord role and colour", cells: (level) => <Tick on color={level.color} /> },
    { label: "Tier channel on Discord", cells: (level) => level.channel || "-" },
    { label: "Support", cells: (level) => level.support },
    { label: "Early access to new services", cells: (level) => <Tick on={level.earlyAccess} color={level.color} /> },
    { label: "Monthly bonus credit", cells: (level) => percent(level.monthlyBps) },
    { label: "Custom rates on request", cells: (level) => <Tick on={level.customRates} color={level.color} /> },
  ];
  return (
    <div id="levels" className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {LOYALTY_LEVELS.map((level, index) => (
          <article key={level.id} className="fx-level rounded-[16px] border border-line bg-surface p-4" style={{ ["--level" as string]: level.color, ["--level-light" as string]: level.colorLight, ["--level-text-light" as string]: level.colorTextLight, borderColor: level.id === currentId ? "var(--level-ink)" : undefined }}>
            <div className="flex items-start justify-between gap-2">
              <ThemeIcon dark={level.icon} light={level.iconLight} size={28} />
              <span className="text-xs text-ink-muted">{index + 1}/6</span>
            </div>
            <h3 className="mt-3 font-display text-xl font-bold text-[var(--level-ink)]">
              {level.name}
            </h3>
            <p className="text-xs text-ink-muted">{level.minPence <= 0 ? `${formatPence(0)} topped up` : level.minPence <= 1 ? "Any top-up" : `${formatPence(level.minPence)}+ topped up`}</p>
            <p className="mt-3 font-display text-2xl font-bold">{level.discountBps ? percent(level.discountBps) : "0%"}</p>
            <p className="text-xs text-ink-muted">off every order</p>
            <p className="mt-2 text-sm">{rewardLabel(level.rewardMilli)} daily rewards</p>
          </article>
        ))}
      </div>
      <div className="overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="border-b border-line bg-surface">
            <tr>
              <th className="px-3 py-3 font-medium">Benefit</th>
              {LOYALTY_LEVELS.map((level) => (
                <th key={level.id} className="fx-level px-3 py-3 text-center font-medium" style={{ ["--level" as string]: level.color, ["--level-light" as string]: level.colorLight, ["--level-text-light" as string]: level.colorTextLight, color: level.id === currentId ? "var(--level-text)" : undefined }}>
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <ThemeIcon dark={level.icon} light={level.iconLight} size={14} />
                    {level.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-line last:border-0">
                <th className="px-3 py-3 text-left font-normal text-ink-muted">{row.label}</th>
                {LOYALTY_LEVELS.map((level) => (
                  <Cell key={level.id} color={level.id === currentId ? level.color : undefined}>
                    {row.cells(level)}
                  </Cell>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {[
          ["Based on top-ups", "Every pound added to the balance counts. Orders and refunds do not change the level."],
          ["Levels never drop", "Once reached, a level stays. Benefits start the moment a top-up lands."],
          ["Synced to Discord", "The bot gives each customer their level role as soon as they connect."],
        ].map(([title, body]) => (
          <article key={title} className="rounded-[16px] border border-line bg-surface p-4">
            <h3 className="text-sm font-medium">{title}</h3>
            <p className="mt-2 text-sm text-ink-muted">{body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
