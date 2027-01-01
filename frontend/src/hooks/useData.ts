import { useEffect, useState } from "react";
import { api, ApiError, errorMessage } from "../services/api";

type Page = { size: number; key: string; cursor: "after" | "before" };
async function fetchRows<T>(path: string, signal: AbortSignal, page: Page) {
  const rows: Record<string, unknown>[] = [];
  let url = path;
  while (true) {
    const batch = await api<Record<string, unknown>[]>(url, "GET", undefined, signal);
    rows.push(...batch);
    if (batch.length < page.size) return rows as T;
    const cursor = batch[batch.length - 1][page.key];
    const next = path + "?" + page.cursor + "=" + cursor;
    if (!cursor || url === next) throw new Error("Could not load more results.");
    url = next;
  }
}

export function useData<T>(path: string, interval = 0, page?: Page) {
  const [result, setResult] = useState<{ path: string; value: T }>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let timer: number;
    async function load() {
      try {
        const value = page
          ? await fetchRows<T>(path, controller.signal, page)
          : await api<T>(path, "GET", undefined, controller.signal);
        if (!controller.signal.aborted) {
          setResult({ path, value });
          setError("");
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) setResult(undefined);
        setError(errorMessage(err));
      } finally {
        if (interval && !controller.signal.aborted) timer = window.setTimeout(load, interval);
      }
    }
    setError("");
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [path, version, interval, page?.size, page?.cursor, page?.key]);
  return {
    data: result?.path === path ? result.value : undefined,
    error,
    refresh: () => setVersion((n) => n + 1),
  };
}
