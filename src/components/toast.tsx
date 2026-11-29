"use client";

import { useEffect, useState } from "react";

export function Toaster() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let timer = 0;
    function onToast(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      if (!detail) return;
      setMessage(detail);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage(null), 4000);
    }
    window.addEventListener("famex-toast", onToast);
    return () => {
      window.removeEventListener("famex-toast", onToast);
      window.clearTimeout(timer);
    };
  }, []);

  if (!message) return null;
  return (
    <div role="status" className="fx-toast fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-[80] max-w-[min(22rem,calc(100%-2rem))] rounded-[10px] border border-line-strong bg-surface px-4 py-3 text-sm text-ink shadow-[0_12px_40px_rgba(0,0,0,0.28)] md:bottom-6 md:right-24">
      {message}
    </div>
  );
}

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent("famex-toast", { detail: message }));
}
