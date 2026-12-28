import { useEffect, useState } from "react";
import { api, errorMessage } from "../services/api";
import type { Listing } from "../types/marketplace";

const pageSize = 24;

export function useMarketplace() {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState("");
  // Listing[] means an array of listings. The type tells React what [] will hold.
  const [items, setItems] = useState<Listing[]>([]);
  const [more, setMore] = useState("");
  const [busy, setBusy] = useState(true);
  const [reserving, setReserving] = useState("");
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
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query, before: cursor });
        const rows = await api<Listing[]>("items?" + params, "GET", undefined, controller.signal);
        if (controller.signal.aborted) return;
        setItems(old => cursor ? old.concat(rows) : rows);
        setMore(rows.length === pageSize ? rows[pageSize - 1]._id : "");
      } catch (err) {
        if (!controller.signal.aborted) setMessage(errorMessage(err));
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, query && !cursor ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, cursor, version]);

  async function reserve(id: string) {
    setReserving(id);
    try {
      await api("items/" + id + "/claim", "PUT");
      setItems(old => old.filter(item => item._id !== id));
      setMessage("Reserved. Find this item in your account.");
    } catch (err) {
      setMessage(errorMessage(err));
      setCursor("");
      refresh(n => n + 1);
    } finally { setReserving(""); }
  }

  return { query, search, items, message, busy, reserving, reserve, more, loadMore: () => setCursor(more) };
}
