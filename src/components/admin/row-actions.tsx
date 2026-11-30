"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { toast } from "../toast";

export type RowAction = {
  label: string;
  href?: string;
  action?: (formData: FormData) => void | Promise<void>;
  fields?: Record<string, string>;
  copy?: string;
  onSelect?: () => void;
  danger?: boolean;
  /** true = confirm with optional reason; "simple" = confirm only */
  confirm?: boolean | "simple";
  icon?: ReactNode;
};

export function RowActions({
  label,
  items,
  children,
  plain = false,
  href,
  onActivate,
  className = "",
}: {
  label: string;
  items: RowAction[];
  children: React.ReactNode;
  plain?: boolean;
  href?: string;
  onActivate?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!open) return;
    function close() {
      setOpen(false);
    }
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function show(x: number, y: number) {
    const width = 240;
    const height = items.reduce((sum, item) => sum + (item.confirm === true ? 112 : item.confirm === "simple" ? 72 : 40), 12);
    setPos({
      x: Math.min(Math.max(8, x), window.innerWidth - width - 8),
      y: Math.min(Math.max(8, y), window.innerHeight - height - 8),
    });
    setOpen(true);
  }

  return (
    <div
      className={plain ? `flex items-center gap-3 ${className}` : `flex items-center gap-3 rounded-[16px] border border-line bg-surface px-4 py-3 ${href || onActivate ? "hover:bg-surface-raised" : ""} ${className}`}
      onContextMenu={(event) => {
        event.preventDefault();
        show(event.clientX, event.clientY);
      }}
    >
      {onActivate ? (
        <button type="button" className="min-w-0 flex-1 cursor-pointer text-left text-ink" onClick={onActivate}>
          {children}
        </button>
      ) : href ? (
        <Link href={href} className="min-w-0 flex-1 text-ink">
          {children}
        </Link>
      ) : plain ? null : (
        <div className="min-w-0 flex-1">{children}</div>
      )}
      {items.length > 0 ? (
        <button
          type="button"
          className="grid size-9 place-items-center rounded-full text-ink-muted hover:bg-surface-raised hover:text-ink"
          aria-label={label}
          aria-expanded={open}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const rect = event.currentTarget.getBoundingClientRect();
            show(rect.right - 240, rect.bottom + 4);
          }}
        >
          {plain ? children : <MoreHorizontal size={16} strokeWidth={1.5} />}
        </button>
      ) : null}
      {open && items.length > 0 ? (
        <>
          <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Close" onClick={() => setOpen(false)} />
          <div className="fixed z-50 w-60 max-w-[calc(100vw-1rem)] overflow-hidden rounded-[12px] border border-line bg-surface p-1 shadow-[0_12px_40px_rgba(0,0,0,0.28)]" style={{ left: pos.x, top: pos.y }} role="menu">
            {items.map((item) =>
              item.href ? (
                <Link key={item.label} href={item.href} className="flex items-center gap-2 rounded-[8px] px-3 py-2 text-sm text-ink hover:bg-surface-raised" role="menuitem" onClick={() => setOpen(false)}>
                  {item.icon}
                  {item.label}
                </Link>
              ) : item.copy != null || item.onSelect ? (
                <button
                  key={item.label}
                  type="button"
                  className={`flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-sm hover:bg-surface-raised ${item.danger ? "text-danger" : "text-ink"}`}
                  role="menuitem"
                  onClick={() => {
                    if (item.copy != null) {
                      void navigator.clipboard.writeText(item.copy);
                      toast("Copied.");
                    }
                    item.onSelect?.();
                    setOpen(false);
                  }}
                  >
                  {item.icon}
                  {item.label}
                </button>
              ) : item.confirm ? (
                <form key={item.label} action={item.action} className="grid min-w-0 gap-2 px-2 py-2" onClick={(event) => event.stopPropagation()}>
                  {Object.entries(item.fields ?? {}).map(([name, value]) => (
                    <input key={name} type="hidden" name={name} value={value} />
                  ))}
                  {item.confirm === true ? (
                    <input name="reason" required minLength={2} maxLength={240} placeholder="Reason" aria-label="Reason" className="fx-input w-full min-w-0" />
                  ) : null}
                  <button type="submit" className={`flex items-center gap-2 rounded-[8px] px-3 py-2 text-left text-sm ${item.danger ? "text-danger" : "text-ink"} hover:bg-surface-raised`}>
                    {item.icon}
                    Confirm {item.label.toLowerCase()}
                  </button>
                </form>
              ) : (
                <form key={item.label} action={item.action}>
                  {Object.entries(item.fields ?? {}).map(([name, value]) => (
                    <input key={name} type="hidden" name={name} value={value} />
                  ))}
                  <button type="submit" className={`flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-sm hover:bg-surface-raised ${item.danger ? "text-danger" : "text-ink"}`} role="menuitem">
                    {item.icon}
                    {item.label}
                  </button>
                </form>
              ),
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
