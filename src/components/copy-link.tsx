"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

export function CopyLink({ value, copy, copied }: { value: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);
  const label = done ? copied : copy;
  return (
    <div className="mt-2 grid gap-2">
      <input className="fx-input fx-well min-w-0" readOnly value={value} aria-label={copy} />
      <button
        type="button"
        className="fx-btn fx-btn-outline w-full"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setDone(true);
        }}
      >
        <Copy size={16} strokeWidth={1.5} />
        {label}
      </button>
    </div>
  );
}
