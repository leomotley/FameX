"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAGE_SIZE_OPTIONS, listHref, pageWindow, type ListState } from "@/lib/admin-list";
import { Tip } from "../tip";

export function AdminPagination({ path, state, total }: { path: string; state: ListState; total: number }) {
  const router = useRouter();
  const { from, to, pages, page } = pageWindow(state.page, state.size, total);
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          {from} to {to} of {total}
        </span>
        <select
          className="fx-input w-auto py-1.5"
          value={state.size}
          aria-label="Rows per page"
          onChange={(event) => router.push(listHref(path, state, { size: Number(event.target.value), page: 1 }))}
        >
          {PAGE_SIZE_OPTIONS.map((size) => (
            <option key={size} value={size}>
              {size} per page
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <span>
          Page {page} of {pages}
        </span>
        {page > 1 ? (
          <Tip label="Previous">
            <Link className="fx-icon-btn" href={listHref(path, state, { page: page - 1 })} aria-label="Previous">
              <ChevronLeft size={16} strokeWidth={1.5} />
            </Link>
          </Tip>
        ) : (
          <span className="fx-icon-btn pointer-events-none opacity-40" aria-hidden>
            <ChevronLeft size={16} strokeWidth={1.5} />
          </span>
        )}
        {page < pages ? (
          <Tip label="Next">
            <Link className="fx-icon-btn" href={listHref(path, state, { page: page + 1 })} aria-label="Next">
              <ChevronRight size={16} strokeWidth={1.5} />
            </Link>
          </Tip>
        ) : (
          <span className="fx-icon-btn pointer-events-none opacity-40" aria-hidden>
            <ChevronRight size={16} strokeWidth={1.5} />
          </span>
        )}
      </div>
    </div>
  );
}
