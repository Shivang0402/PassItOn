import { LegacyClaims } from "./marketplace/LegacyClaims";
import { useState } from "react";
import { api, logout } from "../services/api";
import { Status } from "../components/Common";
import { useAction } from "../hooks/useAction";
import type { Profile } from "../types/marketplace";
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
  const [saved, setSaved] = useState(false);
  const { run, busy, error } = useAction();
  if (page === "list-item")
    return <ListingForm done={() => location.assign("my-listings.html?submitted")} />;
  if (page === "my-listings")
    return <ListingList verified={profile.verificationStatus === "verified"} />;
  return (
    <section className="panel narrow stack">
      <h1>{profile.name}</h1>
      <div className="row">
        <Status value={profile.role} />
        <Status value={profile.verificationStatus} />
      </div>
      <p>
        {profile.email}
        <br />
        {profile.college} · {profile.course} · Class of {profile.graduationYear}
      </p>
      <small>Member ID {profile.id}</small>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const name = new FormData(e.currentTarget).get("name");
          void run(async () => {
            await api("auth/me", "PUT", { name });
            setSaved(true);
            onProfile();
          });
        }}
      >
        <label>
          Display name
          <input
            required
            name="name"
            maxLength={100}
            defaultValue={profile.name}
            onChange={() => setSaved(false)}
          />
        </label>
        <button disabled={busy}>Save changes</button>
        {saved && <p role="status">Name updated.</p>}
      </form>
      <a href="my-listings.html">My listings →</a>
      {profile.verificationStatus === "verified" ? (
        <>
          <a href="requests.html">Requests →</a>
          <a href="exchanges.html">Exchange history →</a>
        </>
      ) : (
        <a href="dashboard.html">Verification status →</a>
      )}
      {profile.verificationStatus === "verified" && <LegacyClaims />}
      <a href="about.html">About PassItOn →</a>
      {error && <p role="alert">{error}</p>}
      <button className="secondary" onClick={() => run(logout)}>
        Sign out
      </button>
    </section>
  );
}
