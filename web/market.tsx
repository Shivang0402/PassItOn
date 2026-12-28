import { useEffect, useState, type FormEvent } from "react";
import { api, tokenKey, type Listing, type Profile } from "./api";

export function Dashboard({ profile }: { profile: Profile }) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState("");
  const [items, setItems] = useState<Listing[]>([]);
  const [more, setMore] = useState("");
  const [busy, setBusy] = useState(true);
  const [reserving, setReserving] = useState("");
  const [message, setMessage] = useState("");
  const [version, refresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query, before: cursor });
        const rows = await api<Listing[]>("items?" + params, "GET", undefined, controller.signal);
        if (controller.signal.aborted) return;
        setItems(old => cursor ? old.concat(rows) : rows);
        setMore(rows.length === 24 ? rows[23]._id : "");
      } catch (err) {
        if (!controller.signal.aborted) setMessage((err as Error).message);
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
      setMessage((err as Error).message);
      setCursor("");
      refresh(n => n + 1);
    } finally { setReserving(""); }
  }

  return <>
    <header className="topbar">
      <h1>Hello, {profile.name}</h1>
      <div className="search-wrapper">
        <i className="fa-solid fa-magnifying-glass search-icon" />
        <input type="search" id="searchInput" placeholder="Search items?" aria-label="Search items"
          maxLength={100} value={query} onChange={e => {
            setQuery(e.target.value); setCursor(""); setItems([]); setMore(""); setMessage("");
          }} />
      </div>
    </header>
    <section className="section">
      <div className="section-header"><h2>Available items</h2></div>
      <p role="status">{message}</p>
      <div className="item-grid">
        {items.map(item => {
          const mine = item.owner === profile.id;
          return <article className="passiton-card" key={item._id}>
            <div className="passiton-photo"><img src={item.imageUrl} alt={item.title} /></div>
            <div className="passiton-info">
              <h3 className="passiton-item">{item.title}</h3>
              <p className="passiton-description">{item.description}</p>
              <div className="passiton-price-button">
                <span className="passiton-price">{item.price ? "\u20b9" + item.price : "Free"}</span>
                <button disabled={mine || !!reserving || busy} onClick={() => reserve(item._id)}>
                  {mine ? "Your listing" : reserving === item._id ? "Reserving?" : "Reserve"}
                </button>
              </div>
            </div>
          </article>;
        })}
      </div>
      {busy ? <p>Loading items?</p> : more ?
        <button className="auth-btn" disabled={!!reserving} onClick={() => setCursor(more)}>Load more</button> :
        !items.length && <p className="empty-state">No available items found.</p>}
    </section>
  </>;
}

function ListingForm({ item, done, cancel }: {
  item?: Listing; done: () => void; cancel?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const image = data.get("image") as File;
    if (!image.name) data.delete("image");
    if (image.size > 5 * 1024 * 1024) return setError("Choose an image under 5 MB.");
    setBusy(true);
    setError("");
    try {
      await api(item ? "items/" + item._id : "items", item ? "PUT" : "POST", data);
      form.reset();
      done();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }
  return <form className="add-item-form" onSubmit={submit}>
    <label className="form-group">Title<input name="title" type="text" defaultValue={item?.title} required /></label>
    <label className="form-group">Description<textarea name="description" rows={3} defaultValue={item?.description} required /></label>
    <label className="form-group">Price (INR, 0 for free)<input name="price" type="number" min="0" step="0.01" defaultValue={item?.price} required /></label>
    <label className="form-group">Photo (optional, up to 5 MB)
      <input name="image" type="file" accept="image/jpeg,image/png,image/gif" />
    </label>
    <button className="auth-btn" disabled={busy}>{item ? "Save changes" : "Create listing"}</button>
    {cancel && <button type="button" disabled={busy} onClick={cancel}>Cancel</button>}
    <p role="alert">{error}</p>
  </form>;
}

export function Account({ page, profile, onProfile }: {
  page: string; profile: Profile; onProfile: (profile: Profile) => void;
}) {
  const full = page === "account";
  const createOnly = page === "list-item";
  const [mine, setMine] = useState<Listing[]>([]);
  const [claimed, setClaimed] = useState<Listing[]>([]);
  const [editing, setEditing] = useState("");
  const [message, setMessage] = useState("");
  const [version, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (createOnly) return;
    const controller = new AbortController();
    const load = (path: string) => api<Listing[]>("items/" + path, "GET", undefined, controller.signal);
    Promise.all([load("mine"), full ? load("claimed") : []]).then(([owned, reserved]) => {
      if (!controller.signal.aborted) { setMine(owned); setClaimed(reserved); }
    }).catch(err => { if (!controller.signal.aborted) setMessage(err.message); });
    return () => controller.abort();
  }, [version, full, createOnly]);

  function saved(text: string) {
    setMessage(text);
    setEditing("");
    refresh(n => n + 1);
  }
  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget));
      const updated = await api<Profile & { token: string }>("auth/me", "PUT", data);
      localStorage.setItem(tokenKey, updated.token);
      onProfile(updated);
      setMessage("Profile updated.");
    } catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }
  async function receive(id: string) {
    setBusy(true);
    try {
      await api("items/" + id, "PUT", { status: "received" });
      saved("Handover recorded.");
    } catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }
  function list(rows: Listing[], owned: boolean) {
    return <section className="section">
      <div className="section-header"><h2>{owned ? "My listings" : "Claimed items"} ({rows.length})</h2></div>
      <div className="account-item-list">
        {!rows.length && <p>No items yet.</p>}
        {rows.map(item => editing === item._id ?
          <ListingForm key={item._id} item={item} done={() => saved("Listing updated.")} cancel={() => setEditing("")} /> :
          <article key={item._id} className="account-item">
            <div className="account-photo"><img src={item.imageUrl} alt={item.title} /></div>
            <div className="account-content">
              <h3 className="account-title">{item.title}</h3>
              <p className="account-description">{item.description}</p>
              <div className="account-meta">
                <span>INR {item.price}</span><span>{item.status}</span>
                <span>{owned ? item.claimedByName && "Claimed by " + item.claimedByName : "Owner: " + item.ownerName}</span>
              </div>
            </div>
            {owned && item.status === "available" &&
              <button className="account-action-btn account-edit-btn" onClick={() => setEditing(item._id)}>Edit</button>}
            {owned && item.status === "claimed" &&
              <button className="account-action-btn account-receive-btn" disabled={busy} onClick={() => receive(item._id)}>Mark received</button>}
          </article>)}
      </div>
    </section>;
  }
  return <>
    <header className="topbar"><h1>{full ? profile.name : createOnly ? "List an item" : "Manage listings"}</h1></header>
    <p role="status">{message}</p>
    {full && <section className="section">
      <h2>Profile</h2>
      <form className="profile-form" onSubmit={updateProfile}>
        <label className="form-group">Name<input type="text" name="name" defaultValue={profile.name} required /></label>
        <label className="form-group">Email<input type="email" name="email" defaultValue={profile.email} required /></label>
        <button className="auth-btn" disabled={busy}>Update profile</button>
      </form>
    </section>}
    {(full || createOnly) && <section className="section">
      <h2>New listing</h2><ListingForm done={() => saved("Listing created.")} />
    </section>}
    {!createOnly && list(mine, true)}
    {full && list(claimed, false)}
  </>;
}
