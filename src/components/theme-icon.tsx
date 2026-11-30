"use client";

import { useSyncExternalStore } from "react";

function subscribe(onStoreChange: () => void) {
  const root = document.documentElement;
  const observer = new MutationObserver(onStoreChange);
  observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  window.addEventListener("storage", onStoreChange);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStoreChange);
  };
}

function getTheme() {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

export function ThemeIcon({
  dark,
  light,
  size = 16,
  className = "",
}: {
  dark: string;
  light?: string;
  size?: number;
  className?: string;
}) {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "dark" as const);
  const src = theme === "light" ? light || dark : dark;
  return <img src={src} alt="" width={size} height={size} className={`shrink-0 ${className}`} style={{ width: size, height: size }} />;
}
