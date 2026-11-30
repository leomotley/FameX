"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { discordCodeAction, discordLinkStatusAction } from "@/lib/actions/discord";

export function DiscordCodeDialog({ initialLinkedName = "" }: { initialLinkedName?: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [linkedName, setLinkedName] = useState(initialLinkedName);

  useEffect(() => {
    if (linkedName) return;
    let cancel = false;
    discordCodeAction({}).then((state) => {
      if (cancel) return;
      if (state.code) setCode(state.code);
      else setError(state.error || "Discord is not available yet.");
    });
    return () => {
      cancel = true;
    };
  }, [linkedName]);

  useEffect(() => {
    if (linkedName) return;
    let cancel = false;
    const tick = () => {
      discordLinkStatusAction().then((state) => {
        if (cancel || !state.linkedName) return;
        setLinkedName(state.linkedName);
      });
    };
    const id = window.setInterval(tick, 2500);
    tick();
    return () => {
      cancel = true;
      window.clearInterval(id);
    };
  }, [linkedName]);

  useEffect(() => {
    if (!linkedName) return;
    const id = window.setTimeout(() => {
      router.replace("/account");
      router.refresh();
    }, 1600);
    return () => window.clearTimeout(id);
  }, [linkedName, router]);

  return (
    <div className="fx-overlay fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md">
      <div className="grid w-[min(24rem,100%)] gap-4 rounded-[16px] border border-line bg-bg p-6" role="dialog" aria-modal="true" aria-labelledby="discord-connect-title">
        <div className="flex items-start justify-between gap-3">
          <h1 id="discord-connect-title" className="font-display text-2xl font-semibold tracking-[-0.03em]">
            {linkedName ? "Discord connected" : "Connect Discord"}
          </h1>
          <Link href="/account" className="fx-btn fx-btn-ghost shrink-0 px-3" aria-label="Close">
            Close
          </Link>
        </div>
        {linkedName ? (
          <>
            <p className="text-sm text-ink-muted">Connected as {linkedName}. Taking you back to your account.</p>
            <Link href="/account" className="fx-btn fx-btn-primary text-center">
              Back to account
            </Link>
          </>
        ) : code ? (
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
            <Link href="/account" className="fx-btn fx-btn-outline text-center">
              Done
            </Link>
          </>
        ) : (
          <p className={error ? "text-sm text-danger" : "text-sm text-ink-muted"}>{error || "Generating your code."}</p>
        )}
      </div>
    </div>
  );
}
