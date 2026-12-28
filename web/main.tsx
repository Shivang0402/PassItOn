import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, errorMessage, logout, type Profile } from "./api";
import { Auth } from "./Auth";
import { Dashboard } from "./Dashboard";
import { Account } from "./Account";
import "../frontend/css/common.css";

const page = location.pathname.split("/").pop()?.split(".")[0] || "login";
const guest = page === "login" || page === "register";
const links = guest ? [
  ["login", "Sign in", "right-to-bracket"]
] : [
  ["dashboard", "Dashboard", "table-columns"], ["account", "Account", "user"],
  ["list-item", "List Item", "plus"], ["my-listings", "My Listings", "box-open"],
  ["about", "About Us", "circle-info"]
];

function App() {
  // With no initial value, profile is undefined until the request finishes.
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!guest) api<Profile>("auth/me").then(setProfile).catch(err => setError(errorMessage(err)));
  }, []);

  function renderPage() {
    if (guest) return <Auth />;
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

async function start() {
  if (guest) await import("../frontend/css/login.css");
  else if (page === "dashboard") await import("../frontend/css/dashboard.css");
  else await import("../frontend/css/account.css");
  const root = document.getElementById("root");
  if (!root) throw new Error("Missing root element.");
  createRoot(root).render(<App />);
}
void start();
