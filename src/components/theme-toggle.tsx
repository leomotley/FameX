"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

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

function getTheme(): "dark" | "light" {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

export function ThemeToggle({ darkLabel, lightLabel, menu = false, boxed = false, sheet = false }: { darkLabel: string; lightLabel: string; menu?: boolean; boxed?: boolean; sheet?: boolean }) {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "dark" as const);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.style.colorScheme = next;
    const color = next === "light" ? "#ffffff" : "#0a0a0a";
    document.querySelectorAll('meta[name="theme-color"]').forEach((node) => {
      node.removeAttribute("media");
      node.setAttribute("content", color);
    });
    localStorage.setItem("theme", next);
  }

  const label = theme === "dark" ? lightLabel : darkLabel;
  const icon = theme === "dark" ? <Moon size={16} strokeWidth={1.5} /> : <Sun size={16} strokeWidth={1.5} />;
  if (sheet) {
    return (
      <button type="button" className="flex w-full items-center gap-3 px-4 py-3.5 text-left" onClick={toggle}>
        {theme === "dark" ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
        <span className="flex-1 text-sm">Theme</span>
        <span className="rounded-full border border-line-strong px-3 py-1 text-xs">{theme === "dark" ? lightLabel : darkLabel}</span>
      </button>
    );
  }
  if (menu) {
    return (
      <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface" onClick={toggle}>
        {icon}
        Theme
      </button>
    );
  }
  return (
    <button type="button" className={boxed ? "fx-icon-btn hover:bg-surface-raised" : "grid size-9 shrink-0 place-items-center rounded-full text-ink hover:bg-surface-raised"} onClick={toggle} aria-label={label}>
      {theme === "dark" ? <Sun size={boxed ? 20 : 16} strokeWidth={1.75} /> : <Moon size={boxed ? 20 : 16} strokeWidth={1.75} />}
    </button>
  );
}
