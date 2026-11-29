export const PAGE_SIZE = 20;

export type ListState = {
  q: string;
  page: number;
  sort: string;
  dir: "asc" | "desc";
  filter: string;
};

export function listState(params: { q?: string; page?: string; sort?: string; dir?: string; filter?: string }, fallbackSort: string): ListState {
  const page = Number(params.page ?? 1);
  return {
    q: (params.q ?? "").trim().slice(0, 80),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    sort: params.sort || fallbackSort,
    dir: params.dir === "asc" ? "asc" : "desc",
    filter: params.filter ?? "",
  };
}

export function listHref(path: string, state: ListState, patch: Partial<ListState> = {}) {
  const next = { ...state, ...patch };
  const search = new URLSearchParams();
  if (next.q) search.set("q", next.q);
  if (next.sort) search.set("sort", next.sort);
  if (next.dir) search.set("dir", next.dir);
  if (next.filter) search.set("filter", next.filter);
  if (next.page > 1) search.set("page", String(next.page));
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}
