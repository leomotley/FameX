"use client";

import { Check } from "lucide-react";

export function Checkbox({
  name,
  label,
  defaultChecked = false,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-ink">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="grid size-4 shrink-0 place-items-center rounded-[4px] border border-line-strong bg-surface peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus)] peer-checked:[&>svg]:opacity-100">
        <Check size={12} strokeWidth={2.5} className="text-accent-ink opacity-0" aria-hidden />
      </span>
      {label}
    </label>
  );
}
