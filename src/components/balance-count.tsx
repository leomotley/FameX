"use client";

import { useEffect, useRef, useState } from "react";
import { formatPence } from "@/lib/format";

export function BalanceCount({ pence }: { pence: number }) {
  const [shown, setShown] = useState(pence);
  const shownRef = useRef(pence);

  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);

  useEffect(() => {
    let frame = 0;
    function run(target: number) {
      const start = shownRef.current;
      if (start === target) return;
      const began = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - began) / 700);
        const eased = 1 - (1 - progress) ** 3;
        setShown(Math.round(start + (target - start) * eased));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(step);
    }
    function onBalance(event: Event) {
      const target = (event as CustomEvent<number>).detail;
      if (typeof target === "number") run(target);
    }
    run(pence);
    window.addEventListener("famex-balance", onBalance);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("famex-balance", onBalance);
    };
  }, [pence]);

  return <p className="stat mt-6">{formatPence(shown)}</p>;
}
