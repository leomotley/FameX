"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

export function CopyUrl({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="mt-3 flex items-center gap-2">
      <input className="fx-input w-full" readOnly value={value} aria-label={label} />
      <button
        type="button"
        className="fx-icon-btn"
        aria-label={done ? "Copied" : label}
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setDone(true);
        }}
      >
        <Copy size={16} strokeWidth={1.5} />
      </button>
    </div>
  );
}
