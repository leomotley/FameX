"use client";

import { useEffect } from "react";

const build = process.env.NEXT_PUBLIC_BUILD_ID || "dev";

function staleClient(reason: unknown) {
  const text = reason instanceof Error ? `${reason.name} ${reason.message}` : String(reason ?? "");
  return /ChunkLoadError|Loading chunk|Loading CSS chunk|Failed to fetch dynamically imported module|Server Action .*not found|was not found on the server|unrecognized action|Failed to load chunk/i.test(text);
}

export function KeepCurrent() {
  useEffect(() => {
    let reloading = false;
    function reloadOnce(key: string) {
      if (reloading) return;
      if (sessionStorage.getItem(key) === "1") return;
      reloading = true;
      sessionStorage.setItem(key, "1");
      location.reload();
    }
    function onError(event: ErrorEvent) {
      if (staleClient(event.error ?? event.message)) reloadOnce("fx-chunk-reload");
    }
    function onReject(event: PromiseRejectionEvent) {
      if (staleClient(event.reason)) reloadOnce("fx-chunk-reload");
    }
    async function matchBuild() {
      if (build === "dev") return;
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) return;
        const live = (await response.text()).trim();
        if (!live || live === "dev" || live === build) {
          sessionStorage.removeItem("fx-build-reload");
          return;
        }
        reloadOnce("fx-build-reload");
      } catch {
        return;
      }
    }
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    const onVisible = () => {
      if (document.visibilityState === "visible") void matchBuild();
    };
    document.addEventListener("visibilitychange", onVisible);
    void matchBuild();
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onReject);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
