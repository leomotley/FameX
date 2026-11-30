"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ListFilter, X } from "lucide-react";
import { listHref, type ListState } from "@/lib/admin-list";

type Filters = {
  email: string;
  twoFactor: string;
  discord: string;
  balance: string;
  access: string;
};

const defaults: Filters = {
  email: "any",
  twoFactor: "any",
  discord: "any",
  balance: "any",
  access: "any",
};

function parseFilter(raw: string): Filters {
  const parts = Object.fromEntries(
    raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [key, value] = part.split(":");
        return [key, value];
      }),
  );
  return {
    email: parts.email || "any",
    twoFactor: parts.twoFactor || "any",
    discord: parts.discord || "any",
    balance: parts.balance || "any",
    access: parts.access || "any",
  };
}

export function encodeCustomerFilters(filters: Filters) {
  return Object.entries(filters)
    .filter(([, value]) => value !== "any")
    .map(([key, value]) => `${key}:${value}`)
    .join(",");
}

export function customerFilterWhere(filter: string) {
  const parsed = parseFilter(filter);
  return {
    ...(parsed.email === "verified" ? { emailVerified: true } : {}),
    ...(parsed.email === "unverified" ? { emailVerified: false } : {}),
    ...(parsed.twoFactor === "on" ? { twoFactorEnabled: true } : {}),
    ...(parsed.twoFactor === "off" ? { twoFactorEnabled: false } : {}),
    ...(parsed.discord === "connected" ? { discordId: { not: null } } : {}),
    ...(parsed.discord === "none" ? { OR: [{ discordId: null }, { discordId: "" }] } : {}),
    ...(parsed.balance === "has" ? { balancePence: { gt: 0 } } : {}),
    ...(parsed.balance === "empty" ? { balancePence: { lte: 0 } } : {}),
    ...(parsed.access === "active" ? { banned: false, disabled: false } : {}),
    ...(parsed.access === "suspended" ? { OR: [{ banned: true }, { disabled: true }] } : {}),
  };
}

const groups: { key: keyof Filters; title: string; options: { value: string; label: string }[] }[] = [
  {
    key: "email",
    title: "Email",
    options: [
      { value: "any", label: "Any" },
      { value: "verified", label: "Verified" },
      { value: "unverified", label: "Unverified" },
    ],
  },
  {
    key: "twoFactor",
    title: "Two-factor",
    options: [
      { value: "any", label: "Any" },
      { value: "on", label: "On" },
      { value: "off", label: "Off" },
    ],
  },
  {
    key: "discord",
    title: "Discord",
    options: [
      { value: "any", label: "Any" },
      { value: "connected", label: "Connected" },
      { value: "none", label: "Not connected" },
    ],
  },
  {
    key: "balance",
    title: "Balance",
    options: [
      { value: "any", label: "Any" },
      { value: "has", label: "Has balance" },
      { value: "empty", label: "Empty" },
    ],
  },
  {
    key: "access",
    title: "Access",
    options: [
      { value: "any", label: "Any" },
      { value: "active", label: "Active" },
      { value: "suspended", label: "Suspended" },
    ],
  },
];

const chipLabels: Record<string, string> = {
  "email:verified": "Email: Verified",
  "email:unverified": "Email: Unverified",
  "twoFactor:on": "2FA: On",
  "twoFactor:off": "2FA: Off",
  "discord:connected": "Discord: Connected",
  "discord:none": "Discord: Not connected",
  "balance:has": "Balance: Has balance",
  "balance:empty": "Balance: Empty",
  "access:active": "Access: Active",
  "access:suspended": "Access: Suspended",
};

export function CustomersFilterChips({ path, state }: { path: string; state: ListState }) {
  const router = useRouter();
  const advanced = state.filter.includes(":");
  const applied = useMemo(() => (advanced ? parseFilter(state.filter) : defaults), [advanced, state.filter]);
  const chips = Object.entries(applied)
    .filter(([, value]) => value !== "any")
    .map(([key, value]) => `${key}:${value}`);

  if (chips.length === 0) return null;

  function apply(next: Filters) {
    router.push(listHref(path, state, { filter: encodeCustomerFilters(next), page: 1 }));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip}
          type="button"
          className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs text-ink"
          onClick={() => {
            const [key] = chip.split(":");
            apply({ ...applied, [key]: "any" });
          }}
        >
          {chipLabels[chip] || chip}
          <X size={12} strokeWidth={1.5} />
        </button>
      ))}
      <button type="button" className="text-xs text-ink-muted hover:text-ink" onClick={() => apply(defaults)}>
        Clear all
      </button>
    </div>
  );
}

export function CustomersFilters({ path, state }: { path: string; state: ListState }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => parseFilter(state.filter.includes(":") ? state.filter : ""));
  const [box, setBox] = useState({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const advanced = state.filter.includes(":");
  const applied = useMemo(() => (advanced ? parseFilter(state.filter) : defaults), [advanced, state.filter]);
  const activeCount = Object.values(applied).filter((value) => value !== "any").length;

  useEffect(() => {
    if (!open) return;
    setDraft(applied);
  }, [open, applied]);

  useEffect(() => {
    if (!open) return;
    function place() {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = 352;
      const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
      const top = Math.min(rect.bottom + 8, window.innerHeight - 24);
      setBox({ top, left });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function apply(next: Filters) {
    router.push(listHref(path, state, { filter: encodeCustomerFilters(next), page: 1 }));
    setOpen(false);
  }

  return (
    <div className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        className="fx-btn fx-btn-outline fx-btn-sm relative"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <ListFilter size={16} strokeWidth={1.5} />
        Filters
        {activeCount > 0 ? (
          <span className="ml-1 grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs text-accent-ink">{activeCount}</span>
        ) : null}
      </button>
      {open ? (
        <div
          ref={panelRef}
          className="fixed z-40 w-[min(22rem,calc(100vw-2rem))] rounded-[16px] border border-line bg-bg p-4 shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
          style={{ top: box.top, left: box.left }}
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="font-medium">Filters</p>
            <button type="button" className="text-sm text-ink-muted hover:text-ink" onClick={() => setDraft(defaults)}>
              Reset
            </button>
          </div>
          <div className="grid gap-4">
            {groups.map((group) => (
              <div key={group.key}>
                <p className="mb-2 text-xs text-ink-muted">{group.title}</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.options.map((option) => {
                    const selected = draft[group.key] === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={`rounded-full px-3 py-1.5 text-sm ${selected ? "bg-accent text-accent-ink" : "bg-surface text-ink-muted hover:text-ink"}`}
                        onClick={() => setDraft((current) => ({ ...current, [group.key]: option.value }))}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-end gap-2">
            <button type="button" className="fx-btn fx-btn-outline fx-btn-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="button" className="fx-btn fx-btn-primary fx-btn-sm" onClick={() => apply(draft)}>
              Show customers
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
