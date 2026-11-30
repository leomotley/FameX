"use client";

import { useRouter } from "next/navigation";
import { ListControls } from "@/components/admin/list-controls";
import { AdminPagination } from "@/components/admin/pagination";
import type { ListState } from "@/lib/admin-list";

/** @deprecated Prefer ListControls + AdminPagination + FilterTabs */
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
  const sortOptions = sorts.flatMap((item) => [
    { value: item.value, dir: "desc" as const, label: `${item.label}, desc` },
    { value: item.value, dir: "asc" as const, label: `${item.label}, asc` },
  ]);
  return (
    <>
      <ListControls
        path={path}
        state={state}
        sortOptions={sortOptions}
        searchLabel={searchLabel}
        extras={
          filters.length > 0 ? (
            <select
              className="fx-input w-auto"
              value={state.filter}
              aria-label="Filter"
              onChange={(event) => {
                const url = new URL(window.location.href);
                if (event.target.value) url.searchParams.set("filter", event.target.value);
                else url.searchParams.delete("filter");
                url.searchParams.delete("page");
                router.push(`${path}${url.search}`);
              }}
            >
              {filters.map((item) => (
                <option key={item.value || "all"} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          ) : null
        }
      />
      <AdminPagination path={path} state={state} total={total} />
    </>
  );
}
