import { useEffect, useState } from "react";
import { About } from "./views/About";
import { api, errorMessage, logout } from "./services/api";
import type { Profile } from "./types/marketplace";
import { Auth } from "./views/Auth";
import { Dashboard } from "./views/Dashboard";
import { Account } from "./views/Account";

export const page = location.pathname.split("/").pop()?.split(".")[0] || "login";
export const guest = page === "login" || page === "register";
const links = guest ? [
  ["login", "Sign in", "right-to-bracket"]
] : [
  ["dashboard", "Dashboard", "table-columns"], ["account", "Account", "user"],
  ["list-item", "List Item", "plus"], ["my-listings", "My Listings", "box-open"],
  ["about", "About Us", "circle-info"]
];

export function App() {
  // With no initial value, profile is undefined until the request finishes.
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!guest && page !== "about") api<Profile>("auth/me").then(setProfile).catch(err => setError(errorMessage(err)));
  }, []);

  function renderPage() {
    if (guest) return <Auth />;
    if (page === "about") return <About />;
    if (!profile) return <p role="status">{error || "Loading account..."}</p>;
    if (page === "dashboard") return <Dashboard profile={profile} />;
    return <Account page={page} profile={profile} onProfile={setProfile} />;
  }

  return <div className="container">
    <aside className="sidebar">
      <div className="logo">PassItOn</div>
      <nav>
        {links.map(([slug, label, icon]) => <a key={slug} href={"/pages/" + slug + ".html"}
          className={page === slug ? "active" : ""}><i className={"fa-solid fa-" + icon} /> {label}</a>)}
        <div className="divider" />
        {guest ? <a href="/index.html">Home</a> :
          <a href="login.html" onClick={e => { e.preventDefault(); logout().catch(err => alert(errorMessage(err))); }}>Sign out</a>}
      </nav>
    </aside>
    <main className="main">{renderPage()}</main>
  </div>;
}
