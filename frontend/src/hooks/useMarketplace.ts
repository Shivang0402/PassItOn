import { useEffect, useState } from "react";
import { api, errorMessage } from "../services/api";
import type { Listing } from "../types/marketplace";

const pageSize = 24;

export function useMarketplace() {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState("");
  const [items, setItems] = useState<Listing[]>([]);
  const [more, setMore] = useState("");
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [version, refresh] = useState(0);

  function search(text: string) {
    setQuery(text);
    setCursor("");
    setItems([]);
    setMore("");
    setMessage("");
  }

  useEffect(() => {
    // Cancel the previous search so its response cannot replace newer results.
    const controller = new AbortController();
    setBusy(true);
    setMessage("");
    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({ q: query, before: cursor });
          const rows = await api<Listing[]>("items?" + params, "GET", undefined, controller.signal);
          if (controller.signal.aborted) return;
          setItems((old) => (cursor ? old.concat(rows) : rows));
          setMore(rows.length === pageSize ? rows[pageSize - 1]._id : "");
        } catch (err) {
          if (!controller.signal.aborted) setMessage(errorMessage(err));
        } finally {
          if (!controller.signal.aborted) setBusy(false);
        }
      },
      query && !cursor ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, cursor, version]);

  return {
    query,
    search,
    items,
    message,
    busy,
    more,
    loadMore: () => setCursor(more),
    retry: () => refresh((n) => n + 1),
  };
}
