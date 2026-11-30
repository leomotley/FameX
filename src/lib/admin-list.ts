export const PAGE_SIZE = 50;
export const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

export type ListState = {
  q: string;
  page: number;
  sort: string;
  dir: "asc" | "desc";
  filter: string;
  size: number;
  tab: string;
};

export function listState(
  params: { q?: string; page?: string; sort?: string; dir?: string; filter?: string; size?: string; tab?: string },
  fallbackSort: string,
): ListState {
  const page = Number(params.page ?? 1);
  const size = Number(params.size ?? PAGE_SIZE);
  return {
    q: (params.q ?? "").trim().slice(0, 80),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    sort: params.sort || fallbackSort,
    dir: params.dir === "asc" ? "asc" : "desc",
    filter: params.filter ?? "",
    size: PAGE_SIZE_OPTIONS.includes(size as (typeof PAGE_SIZE_OPTIONS)[number]) ? size : PAGE_SIZE,
    tab: params.tab ?? "",
  };
}

export function listHref(path: string, state: ListState, patch: Partial<ListState> = {}) {
  const next = { ...state, ...patch };
  const search = new URLSearchParams();
  if (next.q) search.set("q", next.q);
  if (next.sort) search.set("sort", next.sort);
  if (next.dir) search.set("dir", next.dir);
  if (next.filter) search.set("filter", next.filter);
  if (next.tab) search.set("tab", next.tab);
  if (next.size !== PAGE_SIZE) search.set("size", String(next.size));
  if (next.page > 1) search.set("page", String(next.page));
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export function pageWindow(page: number, size: number, total: number) {
  if (total === 0) return { from: 0, to: 0, pages: 1, page: 1 };
  const pages = Math.max(1, Math.ceil(total / size));
  const safePage = Math.min(page, pages);
  const from = (safePage - 1) * size + 1;
  const to = Math.min(safePage * size, total);
  return { from, to, pages, page: safePage };
}
