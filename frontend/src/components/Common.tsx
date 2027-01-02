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
  return (
    <span className={"badge " + value.toLowerCase().replaceAll(" ", "-")}>
      {value.replaceAll("-", " ")}
    </span>
  );
}

export function Buffering({ screen = false }: { screen?: boolean }) {
  return (
    <div
      className={screen ? "buffer buffer-screen" : "buffer"}
      role="status"
      aria-label={screen ? "Loading PassItOn" : "Loading"}
    >
      {screen && (
        <span className="buffer-logo" aria-hidden="true">
          PassItOn
        </span>
      )}
      <span className="buffer-track" aria-hidden="true" />
    </div>
  );
}

export function Loading({ error, retry }: { error: string; retry: () => void }) {
  return error ? (
    <div className="stack loading-error">
      <p role="alert">{error}</p>
      <button onClick={retry}>Try again</button>
    </div>
  ) : (
    <Buffering />
  );
}

export function PageHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="page-heading">
      <h1>{title}</h1>
      {children}
    </header>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="empty">{children}</p>;
}
