import { useEffect, useState } from "react";
import { api, errorMessage, type Listing, type Profile } from "./api";

const pageSize = 24;

export function Dashboard({ profile }: { profile: Profile }) {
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

  return <>
    <header className="topbar">
      <div><h1>Hello, {profile.name}</h1><p>{profile.college}</p></div>
      <div className="search-wrapper">
        <i className="fa-solid fa-magnifying-glass search-icon" />
        <input type="search" id="searchInput" placeholder="Search items..." aria-label="Search items"
          maxLength={100} value={query} onChange={e => search(e.target.value)} />
      </div>
    </header>
    <section className="section">
      <div className="section-header"><h2>Available items</h2></div>
      <p role="status">{message}</p>
      <div className="item-grid">
        {items.map(item => {
          const mine = item.owner === profile.id;
          let buttonText = "Reserve";
          if (mine) buttonText = "Your listing";
          if (reserving === item._id) buttonText = "Reserving...";
          return <article className="passiton-card" key={item._id}>
            <div className="passiton-photo"><img src={item.imageUrl} alt={item.title} /></div>
            <div className="passiton-info">
              <h3 className="passiton-item">{item.title}</h3>
              <p className="passiton-description">{item.description}</p>
              <div className="passiton-price-button">
                <span className="passiton-price">{item.price ? "\u20b9" + item.price : "Free"}</span>
                <button disabled={mine || !!reserving || busy} onClick={() => reserve(item._id)}>
                  {buttonText}
                </button>
              </div>
            </div>
          </article>;
        })}
      </div>
      {busy && <p>Loading items...</p>}
      {!busy && more &&
        <button className="auth-btn" disabled={!!reserving} onClick={() => setCursor(more)}>Load more</button>}
      {!busy && !more && !items.length && <p className="empty-state">No available items found.</p>}
    </section>
  </>;
}

