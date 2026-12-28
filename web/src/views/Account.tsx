import { ListingList } from "../components/ListingList";
import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "../services/api";
import type { Listing, Profile } from "../types/marketplace";
import { ListingForm } from "../components/ListingForm";

type AccountProps = {
  page: string;
  profile: Profile;
  onProfile: (profile: Profile) => void;
};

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
      const updated = await api<Profile>("auth/me", "PUT", data);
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
  const actions = { editing, busy, setEditing, saved, receive };
  return <>
    <header className="topbar"><h1>{heading}</h1></header>
    <p role="status">{message}</p>
    {full && <section className="section">
      <h2>Profile</h2>
      <form className="profile-form" onSubmit={updateProfile}>
        <label className="form-group">Name<input type="text" name="name" defaultValue={profile.name} required /></label>
        <p>{profile.email} (email verified)</p>
        <p>{profile.college} ? {profile.course} ? {profile.graduationYear}</p>
        <p>Student status: {profile.verificationStatus === "review" ? "Enrollment under review" : profile.verificationStatus}</p>
        <button className="auth-btn" disabled={busy}>Update profile</button>
      </form>
    </section>}
    {(full || createOnly) && <section className="section">
      <h2>New listing</h2><ListingForm done={() => saved("Listing created.")} />
    </section>}
    {!createOnly && <ListingList rows={mine} owned {...actions} />}
    {full && <ListingList rows={claimed} {...actions} />}
  </>;
}
