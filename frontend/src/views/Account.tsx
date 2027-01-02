import { Link, useNavigate } from "react-router-dom";
import { LegacyClaims } from "./marketplace/LegacyClaims";
import { useEffect, useState } from "react";
import { api, logout } from "../services/api";
import "../styles/profile.css";
import { useAction } from "../hooks/useAction";
import { useData } from "../hooks/useData";
import type { Thread } from "../types/exchange";
import type { Listing, Profile } from "../types/marketplace";
import { ListingForm } from "./marketplace/ListingForm";
import { ListingList } from "./marketplace/ListingList";

export function Account({
  page,
  profile,
  onProfile,
}: {
  page: string;
  profile: Profile;
  onProfile: () => void;
}) {
  const navigate = useNavigate();
  const { run, busy, error } = useAction();
  if (page === "list-item")
    return <ListingForm done={() => navigate("/my-listings.html?submitted")} />;
  if (page === "my-listings")
    return <ListingList verified={profile.verificationStatus === "verified"} />;
  return (
    <section className="profile">
      <header className="row between">
        <h1>My profile</h1>
        <EditName name={profile.name} onProfile={onProfile} />
      </header>
      <div className="profile-body">
        <section className="member-pass" aria-label="Membership">
          <div className="row between">
            <strong>PassItOn</strong>
            <span>{profile.role === "admin" ? "Administrator" : profile.role}</span>
          </div>
          <div>
            <h2>{profile.name}</h2>
            <span>{profile.college}</span>
          </div>
          <MemberId id={profile.id} />
        </section>
        <div className="profile-details">
          <dl>
            <div>
              <dt>Email</dt>
              <dd>{profile.email}</dd>
            </div>
            {profile.course && (
              <div>
                <dt>Course</dt>
                <dd>{profile.course}</dd>
              </div>
            )}
            {profile.graduationYear > 0 && (
              <div>
                <dt>Graduation</dt>
                <dd>Class of {profile.graduationYear}</dd>
              </div>
            )}
            <div>
              <dt>Verification</dt>
              <dd>
                {profile.verificationStatus === "verified" && <span aria-hidden="true">✓ </span>}
                {
                  {
                    verified: "Verified",
                    review: "In review",
                    rejected: "Rejected",
                    unverified: "Not verified",
                  }[profile.verificationStatus]
                }
                {profile.verificationStatus !== "verified" && profile.verificationReason && (
                  <p>{profile.verificationReason}</p>
                )}
              </dd>
            </div>
          </dl>
          <LegacyClaims />
        </div>
      </div>
      <ProfileActivity />
      <footer className="row between">
        <nav className="row" aria-label="PassItOn information">
          <Link state={{ fromAccount: true }} to="/about.html">
            About PassItOn
          </Link>
          <Link state={{ fromAccount: true }} to="/privacy.html">
            Privacy policy
          </Link>
        </nav>
        <button className="link" disabled={busy} onClick={() => run(logout)}>
          {busy ? "Signing out…" : "Sign out"}
        </button>
      </footer>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function ProfileActivity() {
  const listings = useData<Listing[]>("items/mine");
  const threads = useData<Thread[]>("items/requests", 0, {
    size: 25,
    key: "itemId",
    cursor: "before",
  });
  const trades = threads.data?.flatMap((thread) => thread.requests);
  const sent = threads.data
    ?.filter((thread) => !thread.seller)
    .flatMap((thread) => thread.requests)
    .filter((request) => request.state === "open").length;
  const available = listings.data?.filter(
    (item) => item.status === "available" && item.moderationStatus === "approved",
  ).length;
  const pending = listings.data?.filter((item) => item.moderationStatus === "pending").length;
  const open = trades?.filter((request) => request.state === "open").length;
  const active = trades?.filter((request) => request.state === "accepted").length;
  const completed = trades?.filter((request) => request.state === "completed").length;

  return (
    <section className="profile-activity">
      <h2>Marketplace activity</h2>
      <Link to="/my-listings.html">
        <strong>My listings</strong>
        <span>
          {listings.data
            ? `${available} available · ${pending} pending review`
            : listings.error
              ? "View listings"
              : "Loading…"}
        </span>
      </Link>
      <Link to={open && open !== sent ? "/requests.html?sent=no" : "/requests.html"}>
        <strong>Open requests</strong>
        <span>
          {open !== undefined && sent !== undefined
            ? `${open - sent} received · ${sent} sent`
            : threads.error
              ? "View requests"
              : "Loading…"}
        </span>
      </Link>
      <Link to="/exchanges.html">
        <strong>Exchanges</strong>
        <span>
          {trades
            ? `${active} active · ${completed} completed`
            : threads.error
              ? "View exchanges"
              : "Loading…"}
        </span>
      </Link>
    </section>
  );
}
function MemberId({ id }: { id: string }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(""), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setFeedback("Copied");
    } catch {
      setFeedback("Select the ID to copy it manually.");
    }
  }
  return (
    <div className="member-id">
      <div className="row between">
        <span>Member ID</span>
        <button type="button" aria-label="Copy member ID" onClick={copy}>
          <span role="status">{feedback === "Copied" ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <code>{id}</code>
      {feedback && feedback !== "Copied" && <div role="status">{feedback}</div>}
    </div>
  );
}

function EditName({ name, onProfile }: { name: string; onProfile: () => void }) {
  const [editing, setEditing] = useState(false);

  const [saved, setSaved] = useState(false);
  if (!editing)
    return (
      <div className="row">
        {saved && <small role="status">Name updated</small>}
        <button
          className="secondary"
          onClick={() => {
            setSaved(false);
            setEditing(true);
          }}
        >
          Edit name
        </button>
      </div>
    );
  return (
    <NameForm
      name={name}
      cancel={() => setEditing(false)}
      save={() => {
        onProfile();
        setEditing(false);
        setSaved(true);
      }}
    />
  );
}

function NameForm({ name, cancel, save }: { name: string; cancel: () => void; save: () => void }) {
  const [draft, setDraft] = useState(name);
  const { run, busy, error } = useAction();
  return (
    <form
      className="profile-editor"
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await api("auth/me", "PUT", { name: draft.trim() });
          save();
        });
      }}
    >
      <label>
        Display name
        <input
          autoFocus
          required
          maxLength={100}
          disabled={busy}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") cancel();
          }}
        />
      </label>
      <button disabled={busy || !draft.trim() || draft.trim() === name}>
        {busy ? "Saving…" : "Save"}
      </button>
      <button type="button" className="secondary" disabled={busy} onClick={cancel}>
        Cancel
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
