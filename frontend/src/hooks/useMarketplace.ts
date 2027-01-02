import { useSearchParams } from "react-router-dom";
import { useData } from "./useData";
import type { Listing } from "../types/marketplace";

type Kind = "all" | "free" | "paid";
export type Summary = Pick<
  Listing,
  | "_id"
  | "title"
  | "description"
  | "imageUrl"
  | "imageUrls"
  | "condition"
  | "price"
  | "owner"
  | "ownerName"
  | "createdAt"
>;
type Catalog = { items: Summary[]; counts: Record<Kind, number> };

export function useMarketplace() {
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") ?? "").slice(0, 100);
  const filter = params.get("kind");
  const kind = filter === "free" || filter === "paid" ? filter : "all";
  const order = params.get("sort");
  const sort = order === "low" || order === "high" ? order : "newest";
  const page = /^[1-9][0-9]{0,5}$/.test(params.get("page") ?? "") ? Number(params.get("page")) : 1;
  const layout = params.get("view") === "list" ? "list" : "grid";
  const request = new URLSearchParams({ q: query, kind, sort, page: String(page) });
  const { data, error, refresh } = useData<Catalog>("items/catalog?" + request);

  function change(key: "q" | "kind" | "sort" | "view" | "page", value: string) {
    const next = new URLSearchParams(params);
    if (key !== "view") next.delete("page");
    const defaults = { q: "", kind: "all", sort: "newest", view: "grid", page: "1" };
    if (value === defaults[key]) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: key !== "page" });
  }

  function itemLink(id: string) {
    const next = new URLSearchParams(params);
    next.set("item", id);
    return "/dashboard.html?" + next;
  }

  return {
    query,
    kind,
    sort,
    page,
    layout,
    data,
    error,
    refresh,
    change,
    itemLink,
    pages: data ? Math.ceil(data.counts[kind] / 24) : 0,
    reset: () => setParams(layout === "list" ? { view: "list" } : {}, { replace: true }),
  } as const;
}
