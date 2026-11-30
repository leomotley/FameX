"use client";

import { useState, useTransition } from "react";
import { claimRewardAction } from "@/lib/actions/rewards";
import { formatPence } from "@/lib/format";
import { playClaim } from "./claim-fx";
import { DiscordJoinPrompt } from "./discord-join-prompt";
import { toast } from "./toast";

export function RewardCard({
  claimed,
  capped,
  displayDay,
  amountPence,
  tomorrowAmount,
  marks,
  discordLinked,
  inviteUrl = "",
}: {
  claimed: boolean;
  capped: boolean;
  displayDay: number;
  amountPence: number;
  tomorrowAmount: number;
  marks: boolean[];
  discordLinked: boolean;
  inviteUrl?: string;
}) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(claimed);
  const [askDiscord, setAskDiscord] = useState(false);
  return (
    <article className="rounded-[16px] border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">Daily reward</h2>
        <span className="text-sm text-ink-muted">{done ? "Claimed" : `Day ${displayDay}`}</span>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-2" aria-hidden="true">
        {marks.map((filled, index) => (
          <span key={index} className="grid gap-1">
            <span className={`h-1.5 rounded-full ${filled || (done && index < displayDay) ? "bg-accent" : "bg-surface-raised"}`} />
            <span className="text-center text-xs text-ink-muted">{index + 1}</span>
          </span>
        ))}
      </div>
      {done ? <p className="mt-4 text-sm text-ink-muted">Come back tomorrow for {formatPence(tomorrowAmount)}.</p> : null}
      {!done && capped ? <p className="mt-4 text-sm text-ink-muted">This month&apos;s reward limit is used.</p> : null}
      {!done && !capped ? (
        <button
          type="button"
          className="fx-btn fx-btn-primary mt-4 w-full"
          disabled={pending}
          onClick={() => {
            if (!discordLinked) {
              setAskDiscord(true);
              return;
            }
            start(async () => {
              const result = await claimRewardAction();
              if (result.ok) {
                setDone(true);
                playClaim();
                window.dispatchEvent(new CustomEvent("famex-balance", { detail: result.balancePence }));
                toast(`Claimed. Your balance is ${formatPence(result.balancePence)}.`);
              } else if (result.reason === "discord") setAskDiscord(true);
              else if (result.reason === "cap") toast("This month's reward limit is used.");
              else if (result.reason === "claimed") toast("Today's reward is already claimed.");
            });
          }}
        >
          Claim {formatPence(amountPence)}
        </button>
      ) : null}
      {askDiscord ? <DiscordJoinPrompt inviteUrl={inviteUrl} variant="daily" onClose={() => setAskDiscord(false)} /> : null}
    </article>
  );
}
