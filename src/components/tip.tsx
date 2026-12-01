"use client";

import { useState, type ReactNode } from "react";

export function Tip({ label, children }: { label: string; children: ReactNode }) {
  const [tip, setTip] = useState<{ top: number; left: number; above: boolean } | null>(null);

  function show(target: HTMLElement) {
    const rect = target.getBoundingClientRect();
    const above = rect.top > 44;
    setTip({
      top: above ? rect.top - 8 : rect.bottom + 8,
      left: Math.min(Math.max(rect.left + rect.width / 2, 16), window.innerWidth - 16),
      above,
    });
  }

  return (
    <span
      className="relative inline-flex items-center gap-2 text-ink-muted"
      onMouseEnter={(event) => show(event.currentTarget)}
      onMouseLeave={() => setTip(null)}
      onFocus={(event) => show(event.currentTarget)}
      onBlur={() => setTip(null)}
    >
      {children}
      {tip ? (
        <span
          role="tooltip"
          className={`pointer-events-none fixed z-[60] whitespace-nowrap rounded-[8px] bg-ink px-2 py-1 text-xs text-bg ${tip.above ? "-translate-x-1/2 -translate-y-full" : "-translate-x-1/2"}`}
          style={{ top: tip.top, left: tip.left }}
        >
          {label}
        </span>
      ) : null}
    </span>
  );
}
