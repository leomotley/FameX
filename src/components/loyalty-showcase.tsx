import Link from "next/link";
import { Check } from "lucide-react";
import { formatPence } from "@/lib/format";
import { LOYALTY_LEVELS, type LoyaltyLevel } from "@/lib/loyalty-levels";
import { ThemeIcon } from "./theme-icon";

function percent(bps: number) {
  if (bps <= 0) return "0%";
  const value = bps / 100;
  return `${Number.isInteger(value) ? value : value}%`;
}

function multiplier(milli: number) {
  const value = milli / 1000;
  return `x${Number.isInteger(value) ? value : value}`;
}

function requirement(minPence: number) {
  if (minPence <= 0) return "Everyone starts here";
  if (minPence <= 1) return "Any top-up";
  return `${formatPence(minPence)} topped up`;
}

function perks(level: LoyaltyLevel) {
  return [
    `${multiplier(level.rewardMilli)} daily rewards`,
    `${level.support} support`,
    ...(level.channel ? [`${level.channel} channel`] : []),
    ...(level.earlyAccess ? ["Early access"] : []),
    ...(level.monthlyBps > 0 ? [`${percent(level.monthlyBps)} monthly bonus`] : []),
    ...(level.customRates ? ["Custom rates on request"] : []),
  ];
}

const rows: { label: string; value: (level: LoyaltyLevel) => string }[] = [
  { label: "Discount", value: (level) => percent(level.discountBps) },
  { label: "Daily rewards", value: (level) => multiplier(level.rewardMilli) },
  { label: "Support", value: (level) => level.support },
  { label: "Discord channel", value: (level) => level.channel || "General" },
  { label: "Early access", value: (level) => (level.earlyAccess ? "Yes" : "No") },
  { label: "Monthly bonus", value: (level) => (level.monthlyBps ? percent(level.monthlyBps) : "No") },
  { label: "Custom rates", value: (level) => (level.customRates ? "Yes" : "No") },
];

function levelStyle(level: LoyaltyLevel) {
  return {
    ["--level" as string]: level.color,
    ["--level-light" as string]: level.colorLight,
    ["--level-text-light" as string]: level.colorTextLight,
  };
}

export function LoyaltyShowcase({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <section className="fx-frame px-6 pb-4 pt-8 md:pt-12">
        <h1 className="font-display text-[clamp(48px,8vw,72px)] font-bold leading-none tracking-[-0.045em]">Loyalty</h1>
        <div className="mx-auto mt-8 flex max-w-3xl items-start md:mt-10">
          {LOYALTY_LEVELS.map((level, index) => (
            <div key={level.id} className="contents">
              {index > 0 ? (
                <span
                  aria-hidden
                  className="fx-level-line mx-1.5 mt-[17px] h-0.5 min-w-2 flex-1 rounded-full md:mx-3 md:mt-[21px]"
                  style={{
                    ["--from" as string]: LOYALTY_LEVELS[index - 1].color,
                    ["--to" as string]: level.color,
                    ["--from-light" as string]: LOYALTY_LEVELS[index - 1].colorLight,
                    ["--to-light" as string]: level.colorLight,
                  }}
                />
              ) : null}
              <div className="fx-level grid w-12 shrink-0 justify-items-center gap-2 sm:w-14" style={levelStyle(level)}>
                <span className="grid size-9 place-items-center rounded-[12px] bg-[var(--level-fill)] md:size-11 md:rounded-[14px]">
                  <ThemeIcon dark={level.icon} light={level.iconLight} size={20} className="md:size-5" />
                </span>
                <span className="text-center text-[10px] font-medium leading-tight text-[var(--level-text)] sm:text-xs">{level.name}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="fx-frame grid gap-4 px-6 pt-8 md:grid-cols-2 md:pt-6 xl:grid-cols-3">
        {LOYALTY_LEVELS.map((level, index) => (
          <article key={level.id} className="fx-level relative overflow-hidden rounded-[20px] border border-line bg-surface p-5" style={levelStyle(level)}>
            <span className="absolute inset-x-0 top-0 h-1 bg-[var(--level-ink)]" aria-hidden />
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-10 place-items-center rounded-[12px] bg-[var(--level-fill)]">
                <ThemeIcon dark={level.icon} light={level.iconLight} size={22} />
              </span>
              <span className="text-xs text-ink-muted">{index + 1} / 6</span>
            </div>
            <h2 className="mt-4 font-display text-[28px] font-bold leading-none tracking-[-0.03em] text-[var(--level-ink)]">{level.name}</h2>
            <p className="mt-2 text-sm text-ink-muted">{requirement(level.minPence)}</p>
            <p className="mt-6 font-display text-[52px] font-bold leading-none tracking-[-0.04em]">{percent(level.discountBps)}</p>
            <p className="mt-1 text-sm text-ink-muted">off every order</p>
            <ul className="mt-5 grid gap-2">
              {perks(level).map((line) => (
                <li key={line} className="flex items-center gap-2 text-sm">
                  <Check size={14} strokeWidth={2.5} className="text-[var(--level-text)]" />
                  {line}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section id="levels" className="fx-frame px-6 pt-12 md:pt-16">
        <h2 className="font-display text-[clamp(32px,4vw,44px)] font-bold leading-none tracking-[-0.035em]">Compare every benefit</h2>
        <div className="mt-6 overflow-x-auto rounded-[20px] border border-line">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className="px-4 py-3 font-medium text-ink-muted">Benefit</th>
                {LOYALTY_LEVELS.map((level) => (
                  <th key={level.id} className="fx-level px-3 py-3 text-center font-medium text-[var(--level-text)]" style={levelStyle(level)}>
                    {level.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-line last:border-0">
                  <th className="px-4 py-3 text-left font-normal text-ink-muted">{row.label}</th>
                  {LOYALTY_LEVELS.map((level) => (
                    <td key={level.id} className="px-3 py-3 text-center">
                      {row.value(level)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="fx-frame px-6 pb-16 pt-16 md:pb-24">
        <div className="relative flex min-h-72 flex-col justify-center gap-8 overflow-hidden rounded-[28px] bg-accent px-6 py-10 text-accent-ink sm:px-16 md:min-h-80 md:px-[88px] md:py-12">
          <h2 className="max-w-[68%] font-display text-[clamp(40px,6vw,72px)] font-bold leading-none tracking-[-0.045em] sm:max-w-[640px]">Start today</h2>
          <Link href={signedIn ? "/funds" : "/sign-up"} className="fx-btn h-14 w-fit bg-[#0a0a0a] px-8 text-base text-[#f5f5f2] hover:bg-[#141414]">
            {signedIn ? "Add funds" : "Create account"}
          </Link>
          <div className="pointer-events-none absolute bottom-0 right-4 flex items-end gap-2 sm:right-8 sm:gap-3 md:right-14">
            <span className="h-12 w-8 rounded-t-[10px] bg-[#0a0a0a]/20 sm:h-[70px] sm:w-14 sm:rounded-t-[14px]" />
            <span className="h-20 w-8 rounded-t-[10px] bg-[#0a0a0a]/35 sm:h-[120px] sm:w-14 sm:rounded-t-[14px]" />
            <span className="h-28 w-8 rounded-t-[10px] bg-[#0a0a0a]/60 sm:h-[170px] sm:w-14 sm:rounded-t-[14px]" />
            <span className="h-36 w-8 rounded-t-[10px] bg-[#0a0a0a] sm:h-[230px] sm:w-14 sm:rounded-t-[14px]" />
          </div>
        </div>
      </section>
    </>
  );
}
