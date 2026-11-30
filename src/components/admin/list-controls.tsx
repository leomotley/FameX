"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { listHref, type ListState } from "@/lib/admin-list";

export function ListControls({
  path,
  state,
  sortOptions,
  searchLabel,
  filters,
  extras,
  children,
}: {
  path: string;
  state: ListState;
  sortOptions: { value: string; dir: "asc" | "desc"; label: string }[];
  searchLabel: string;
  filters?: { value: string; label: string }[];
  extras?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const [q, setQ] = useState(state.q);

  useEffect(() => {
    setQ(state.q);
  }, [state.q]);

  useEffect(() => {
    if (q === state.q) return;
    const handle = window.setTimeout(() => {
      router.push(listHref(path, { ...state, q, page: 1 }));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [q, path, router, state]);

  const current = `${state.sort}:${state.dir}`;
  const known = sortOptions.some((item) => `${item.value}:${item.dir}` === current);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
        <label className="relative min-w-[12rem] flex-1">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            className="fx-input w-full pl-9"
            value={q}
            placeholder={searchLabel}
            aria-label={searchLabel}
            onChange={(event) => setQ(event.target.value)}
          />
        </label>
        <select
          className="fx-input w-auto shrink-0"
          value={known ? current : `${sortOptions[0]?.value}:${sortOptions[0]?.dir}`}
          aria-label="Sort"
          onChange={(event) => {
            const [sort, dir] = event.target.value.split(":");
            router.push(listHref(path, state, { sort, dir: dir as ListState["dir"], page: 1, q }));
          }}
        >
          {sortOptions.map((item) => (
            <option key={`${item.value}:${item.dir}`} value={`${item.value}:${item.dir}`}>
              {item.label}
            </option>
          ))}
        </select>
        {filters && filters.length > 0 ? (
          <select
            className="fx-input w-auto shrink-0"
            value={state.filter}
            aria-label="Filter"
            onChange={(event) => {
              router.push(listHref(path, state, { filter: event.target.value, page: 1, q }));
            }}
          >
            {filters.map((item) => (
              <option key={item.value || "all"} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        ) : null}
        {extras}
      </div>
      {children}
    </div>
  );
}
