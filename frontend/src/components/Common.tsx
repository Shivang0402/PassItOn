export const price = (n: number) =>
  n === 0 ? "Free" : "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const time = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export function Status({ value }: { value: string }) {
  return <span className={"badge " + value}>{value.replaceAll("-", " ")}</span>;
}

export function Loading({ error, retry }: { error: string; retry: () => void }) {
  return error ? (
    <div className="stack">
      <p role="alert">{error}</p>
      <button onClick={retry}>Try again</button>
    </div>
  ) : (
    <p role="status">Loading…</p>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="empty">{children}</p>;
}
