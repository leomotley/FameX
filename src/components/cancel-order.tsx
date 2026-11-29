"use client";

import { useTransition } from "react";
import { cancelAction } from "@/lib/actions/orders";
import { toast } from "./toast";

export function CancelOrder({ number, label }: { number: number; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="fx-btn fx-btn-danger w-full"
      disabled={pending}
      onClick={() => {
        start(async () => {
          const result = await cancelAction(number);
          toast(result.ok ? "Order cancelled. The charge is back on your balance." : "This order can't be cancelled.");
        });
      }}
    >
      {label}
    </button>
  );
}
