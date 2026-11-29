import type { ReactNode } from "react";

export function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="group relative inline-flex items-center gap-2 text-ink-muted">
      {children}
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-ink px-2 py-1 text-xs text-bg group-hover:block group-focus-within:block">
        {label}
      </span>
    </span>
  );
}
