"use client";

import { useEffect } from "react";
import { formatPence } from "@/lib/format";
import { toast } from "./toast";

const SEEN_KEY = "famex.seenOrders";

export function RewardMoments({ welcomePence, finished }: { welcomePence: number; finished: { number: number; name: string; updatedAt: string }[] }) {
  useEffect(() => {
    if (welcomePence > 0) toast(`Welcome credit of ${formatPence(welcomePence)} is on your balance.`);
    const stored = readSeen();
    const recent = Date.now() - 2 * 24 * 60 * 60 * 1000;
    const fresh = finished.filter((order) => !stored.has(order.number) && new Date(order.updatedAt).getTime() >= recent);
    if (fresh[0]) toast(`Order ${fresh[0].number} is finished.`);
    for (const order of finished) stored.add(order.number);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...stored].slice(-40)));
  }, [finished, welcomePence]);
  return null;
}

function readSeen() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === "number") : []);
  } catch {
    return new Set<number>();
  }
}
