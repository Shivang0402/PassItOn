import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { api, errorMessage, logout, tokenKey, type Profile } from "./api";
import { Dashboard } from "./Dashboard";
import { Account } from "./Account";
import "../frontend/css/common.css";

const page = location.pathname.split("/").pop()?.split(".")[0] || "login";
const guest = page === "login" || page === "register";
const links = guest ? [
  ["login", "Sign in", "right-to-bracket"], ["register", "Register", "user-plus"]
] : [
  ["dashboard", "Dashboard", "table-columns"], ["account", "Account", "user"],
  ["list-item", "List Item", "plus"], ["my-listings", "My Listings", "box-open"],
  ["about", "About Us", "circle-info"]
];

function Auth() {
  const register = page === "register";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // FormEvent<HTMLFormElement> makes event.currentTarget an HTML form.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { name, email, password, confirm } = Object.fromEntries(new FormData(event.currentTarget));
    if (register && password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const result = await api<{ token: string }>("auth/" + page, "POST", { name, email, password });
      localStorage.setItem(tokenKey, result.token);
      location.replace("/pages/dashboard.html");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  const passwordHint = register ? "new-password" : "current-password";
  const fields = register ? ["name", "email", "password", "confirm"] : ["email", "password"];
  return <>
    <h1 className="topbar">{register ? "Create an account" : "Sign in"}</h1>
    <div className="auth-card">
      <form onSubmit={submit}>
        {fields.map(field => {
          const secret = field === "password" || field === "confirm";
          const inputType = field === "name" ? "text" : field;
          return <div key={field} className="form-group">
            <input id={field} name={field} type={secret ? "password" : inputType}
              autoComplete={secret ? passwordHint : field}
              required minLength={secret ? 6 : undefined} placeholder=" " />
            <label htmlFor={field}>{field === "confirm" ? "Confirm password" : field[0].toUpperCase() + field.slice(1)}</label>
          </div>;
        })}
        <button className="auth-btn" disabled={busy}>{register ? "Register" : "Sign in"}</button>
        <p role="alert" className="error-message">{error}</p>
      </form>
      <div className="auth-links"><a href={register ? "login.html" : "register.html"}>
        {register ? "Already registered? Sign in" : "Create an account"}
      </a></div>
    </div>
  </>;
}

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
          <a href="login.html" onClick={e => { e.preventDefault(); logout(); }}>Sign out</a>}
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
