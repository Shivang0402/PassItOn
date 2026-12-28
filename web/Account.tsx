import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, tokenKey, type Listing, type Profile } from "./api";
import { ListingForm } from "./ListingForm";

type AccountProps = {
  page: string;
  profile: Profile;
  onProfile: (profile: Profile) => void;
};

// & combines the profile fields with the token returned after an update.
type UpdatedProfile = Profile & { token: string };

export function Account({ page, profile, onProfile }: AccountProps) {
  const full = page === "account";
  const createOnly = page === "list-item";
  let heading = "Manage listings";
  if (full) heading = profile.name;
  if (createOnly) heading = "List an item";

  const [mine, setMine] = useState<Listing[]>([]);
  const [claimed, setClaimed] = useState<Listing[]>([]);
  const [editing, setEditing] = useState("");
  const [message, setMessage] = useState("");
  const [version, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (createOnly) return;
    const controller = new AbortController();
    async function loadListings() {
      const { signal } = controller;
      try {
        const owned = await api<Listing[]>("items/mine", "GET", undefined, signal);
        if (!signal.aborted) setMine(owned);
        if (full && !signal.aborted) {
          const reserved = await api<Listing[]>("items/claimed", "GET", undefined, signal);
          if (!signal.aborted) setClaimed(reserved);
        }
      } catch (err) {
        if (!signal.aborted) setMessage(errorMessage(err));
      }
    }
    void loadListings();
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
      const updated = await api<UpdatedProfile>("auth/me", "PUT", data);
      localStorage.setItem(tokenKey, updated.token);
      onProfile(updated);
      setMessage("Profile updated.");
    } catch (err) { setMessage(errorMessage(err)); }
    finally { setBusy(false); }
  }
  async function receive(id: string) {
    setBusy(true);
    try {
      await api("items/" + id, "PUT", { status: "received" });
      saved("Handover recorded.");
    } catch (err) { setMessage(errorMessage(err)); }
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
    <header className="topbar"><h1>{heading}</h1></header>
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
