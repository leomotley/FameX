"use client";

import { useEffect } from "react";

export function Pwa() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const worker = navigator.serviceWorker;
    if (worker.controller) {
      void worker.register("/sw.js");
      return;
    }
    void worker.getRegistrations().then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())));
  }, []);
  return null;
}
