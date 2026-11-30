"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CopyValue({ value, label }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 text-left"
      aria-label={label || "Copy"}
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setDone(true);
        window.setTimeout(() => setDone(false), 1200);
      }}
    >
      <span className="font-mono text-sm">{value}</span>
      {done ? <Check size={14} strokeWidth={1.5} className="text-accent-text" /> : <Copy size={14} strokeWidth={1.5} className="text-ink-muted" />}
    </button>
  );
}
