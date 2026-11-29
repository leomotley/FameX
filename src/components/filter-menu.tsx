"use client";

import { useEffect, useRef, useState } from "react";
import { ListFilter } from "lucide-react";
import { PlatformIcon } from "./platform-icon";

export function FilterMenu({
  label,
  groups,
}: {
  label: string;
  groups: { id: string; title: string; value: string; options: { value: string; label: string; icon?: string }[]; onChange: (value: string) => void }[];
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState({ top: 0, left: 0, maxHeight: 320 });
  const active = groups.filter((group) => group.value !== "all").length;
  useEffect(() => {
    if (!open) return;
    function place() {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = 256;
      const gap = 8;
      const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
      const spaceAbove = rect.top - gap - 8;
      const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const maxHeight = Math.max(160, Math.floor(openUp ? spaceAbove : spaceBelow));
      const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
      const top = openUp ? Math.max(8, rect.top - gap - maxHeight) : rect.bottom + gap;
      setBox({ top, left, maxHeight });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);
  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        className="fx-icon-btn relative"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <ListFilter size={16} strokeWidth={1.5} />
        {active > 0 ? <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-accent" /> : null}
      </button>
      {open ? (
        <div
          className="fixed z-30 w-64 overflow-y-auto rounded-[16px] border border-line bg-surface p-2 shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
          style={{ top: box.top, left: box.left, maxHeight: box.maxHeight }}
        >
          {groups.map((group) => (
            <div key={group.id} className="p-2">
              <p className="px-2 pb-1 text-xs text-ink-muted">{group.title}</p>
              <div className="grid">
                {group.options.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`flex items-center gap-2 rounded-[10px] px-2 py-2 text-left text-sm ${group.value === option.value ? "bg-surface-raised text-ink" : "text-ink-muted hover:bg-surface-raised hover:text-ink"}`}
                    onClick={() => {
                      group.onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    {option.icon ? <PlatformIcon name={option.icon} /> : null}
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
