import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useData } from "../hooks/useData";
import { api, errorMessage } from "../services/api";
import "../styles/notifications.css";

type Notice = {
  _id: string; heading: string; details: string[]; text: string;
  createdAt: string; read: boolean; page: string; path: string;
};
type Feed = { items: Notice[]; more: boolean };
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function Notifications() {
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const count = useData<{ unread: number }>("notifications/count", 30000);
  const total = count.data?.unread ?? 0;
  const query = new URLSearchParams();
  if (unread) query.set("unread", "1");
  if (history.length) query.set("before", history[history.length - 1]);
  const feed = useData<Feed>(open ? "notifications?" + query : "", 30000);

  useEffect(() => { panel.current?.hidePopover(); }, [location.key]);

  async function mark(id: string, path?: string) {
    setBusy(true);
    setError("");
    try {
      await api("notifications/" + id + "/read", "PUT");
      if (id === "all" || (unread && feed.data?.items.length === 1)) setHistory([]);
      count.refresh();
      feed.refresh();
      if (path) navigate(path);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="notice-bell" popoverTarget="inbox"
      aria-label={total ? "Notifications, " + total + " unread" : "Notifications"} aria-expanded={open}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 6-2.5 8h17C20.5 15 18 15 18 9ZM10 20a2.3 2.3 0 0 0 4 0" />
      </svg>
      {total > 0 && <span>{total > 99 ? "99+" : total}</span>}
    </button>
    <div ref={panel} popover="auto" id="inbox" role="region" aria-label="Notifications"
      onToggle={e => {
        const shown = e.newState === "open";
        setOpen(shown);
        if (shown) { setHistory([]); setUnread(false); setError(""); count.refresh(); }
      }}>
      <header>
        <div className="notice-row">
          <h2>Notifications</h2>
          <button popoverTarget="inbox" popoverTargetAction="hide" aria-label="Close notifications" className="notice-close">&times;</button>
        </div>
        <div className="notice-row">
          <button aria-pressed={!unread} onClick={() => { setUnread(false); setHistory([]); }}>All</button>
          <button aria-pressed={unread} onClick={() => { setUnread(true); setHistory([]); }}>Unread{total ? " (" + total + ")" : ""}</button>
          {(total > 0 || feed.data?.items.some(n => !n.read)) &&
            <button className="notice-all" disabled={busy} onClick={() => mark("all")}>Mark all as read</button>}
        </div>
      </header>
      {(error || feed.error) && <div role="alert">{error || feed.error}
        <button onClick={() => { setError(""); feed.refresh(); count.refresh(); }}>Retry</button>
      </div>}
      <div className="notice-scroll" key={query.toString()}>
        {!feed.data && !feed.error && <p role="status">Loading notifications...</p>}
        {feed.data?.items.length === 0 && <p role="status">{unread ? "You're all caught up." : "No notifications yet."}</p>}
        {feed.data?.items.map(n => (
          <article key={n._id} className={n.read ? "" : "is-unread"}>
            <div className="notice-row">
              <time dateTime={n.createdAt}>{date.format(new Date(n.createdAt))}</time>
              {!n.read && <button disabled={busy} onClick={() => mark(n._id)}>Mark as read</button>}
            </div>
            <h3>{n.heading}</h3>
            {n.details.map(detail => <div key={detail}>{detail}</div>)}
            <p>{n.text}</p>
            <button disabled={busy} onClick={() => n.read ? navigate(n.path) : mark(n._id, n.path)}>
              Open {n.page} &rarr;
            </button>
          </article>
        ))}
      </div>
      {(history.length > 0 || feed.data?.more) && <footer className="notice-row">
        <button disabled={!history.length} onClick={() => setHistory(history.slice(0, -1))}>&larr; Newer</button>
        <button disabled={!feed.data?.more} onClick={() => {
          const items = feed.data?.items;
          if (items?.length) setHistory([...history, items[items.length - 1]._id]);
        }}>Older &rarr;</button>
      </footer>}
    </div>
  </>;
}
