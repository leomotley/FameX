"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAGE_SIZE, listHref, type ListState } from "@/lib/admin-list";
import { Tip } from "../tip";

export function ListToolbar({
  path,
  state,
  total,
  sorts,
  filters,
  searchLabel,
}: {
  path: string;
  state: ListState;
  total: number;
  sorts: { value: string; label: string }[];
  filters: { value: string; label: string }[];
  searchLabel: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(state.q);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(state.page, pages);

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

  function go(patch: Partial<ListState>) {
    router.push(listHref(path, { ...state, q, page: 1, ...patch }));
  }

  return (
    <div className="mt-6 flex flex-wrap items-center gap-2">
      <input
        className="fx-input w-full max-w-xs"
        value={q}
        placeholder={searchLabel}
        aria-label={searchLabel}
        onChange={(event) => setQ(event.target.value)}
      />
      <select className="fx-input w-auto" value={state.sort} aria-label="Sort" onChange={(event) => go({ sort: event.target.value })}>
        {sorts.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      <select className="fx-input w-auto" value={state.dir} aria-label="Direction" onChange={(event) => go({ dir: event.target.value as ListState["dir"] })}>
        <option value="desc">Descending</option>
        <option value="asc">Ascending</option>
      </select>
      <select className="fx-input w-auto" value={state.filter} aria-label="Filter" onChange={(event) => go({ filter: event.target.value })}>
        {filters.map((item) => (
          <option key={item.value || "all"} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      <div className="ml-auto flex items-center gap-2 text-sm text-ink-muted">
        {page > 1 ? (
          <Tip label="Previous">
            <Link className="fx-icon-btn" href={listHref(path, { ...state, q, page: page - 1 })} aria-label="Previous">
              <ChevronLeft size={16} strokeWidth={1.5} />
            </Link>
          </Tip>
        ) : null}
        <span>
          {page} / {pages}
        </span>
        {page < pages ? (
          <Tip label="Next">
            <Link className="fx-icon-btn" href={listHref(path, { ...state, q, page: page + 1 })} aria-label="Next">
              <ChevronRight size={16} strokeWidth={1.5} />
            </Link>
          </Tip>
        ) : null}
      </div>
    </div>
  );
}
