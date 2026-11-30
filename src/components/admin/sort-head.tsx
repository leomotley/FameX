import Link from "next/link";
import { listHref, type ListState } from "@/lib/admin-list";

export function sortHref(path: string, state: ListState, column: string) {
  const dir = state.sort === column && state.dir === "desc" ? "asc" : "desc";
  return listHref(path, { ...state, sort: column, dir, page: 1 });
}

export function SortHead({
  label,
  column,
  state,
  path,
  className = "",
}: {
  label: string;
  column: string;
  state: ListState;
  path: string;
  className?: string;
}) {
  const active = state.sort === column;
  return (
    <th className={`px-3 py-3 font-medium ${className}`}>
      <Link href={sortHref(path, state, column)} className={active ? "text-ink" : "text-ink-muted"}>
        {label}
        {active ? (state.dir === "asc" ? " ↑" : " ↓") : ""}
      </Link>
    </th>
  );
}
