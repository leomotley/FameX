"use client";

import { useEffect, useState } from "react";
import { Copy, Share } from "lucide-react";

export function CopyLink({ value, copy, copied }: { value: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const label = done ? copied : copy;
  useEffect(() => {
    setCanShare(typeof navigator.share === "function");
  }, []);
  return (
    <div className="mt-2 grid gap-2">
      <input className="fx-input fx-well min-w-0" readOnly value={value} aria-label={copy} />
      <div className={canShare ? "grid gap-2 sm:grid-cols-2" : "grid gap-2"}>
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
        {canShare ? (
          <button
            type="button"
            className="fx-btn fx-btn-primary w-full"
            onClick={async () => {
              try {
                await navigator.share({ title: "FameX", text: "Join FameX", url: value });
              } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") return;
              }
            }}
          >
            <Share size={16} strokeWidth={1.5} />
            Share
          </button>
        ) : null}
      </div>
    </div>
  );
}
