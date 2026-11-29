"use client";

import { useEffect, useState } from "react";
import { discordCodeAction } from "@/lib/actions/discord";

export function DiscordCodeDialog() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancel = false;
    discordCodeAction({}).then((state) => {
      if (cancel) return;
      if (state.code) setCode(state.code);
      else setError(state.error || "Discord is not available yet.");
    });
    return () => {
      cancel = true;
    };
  }, []);

  return (
    <div className="fx-overlay fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
      <div className="grid w-[min(24rem,100%)] gap-4 rounded-[16px] border border-line bg-bg p-6" role="dialog" aria-modal="true" aria-labelledby="discord-connect-title">
        <h1 id="discord-connect-title" className="font-display text-2xl font-semibold tracking-[-0.03em]">
          Connect Discord
        </h1>
        {code ? (
          <>
            <p className="text-sm text-ink-muted">In Discord, run /connect and enter this code. It expires in 10 minutes.</p>
            <p className="figure text-center text-3xl tracking-[0.18em]">{code}</p>
            <button
              type="button"
              className="fx-btn fx-btn-primary"
              onClick={async () => {
                await navigator.clipboard.writeText(code);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy code"}
            </button>
          </>
        ) : (
          <p className={error ? "text-sm text-danger" : "text-sm text-ink-muted"}>{error || "Generating your code."}</p>
        )}
      </div>
    </div>
  );
}
