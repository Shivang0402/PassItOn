import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { api, logout, tokenKey, type Profile } from "./api";
import { Dashboard, Account } from "./market";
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
      setError((err as Error).message);
      setBusy(false);
    }
  }
  const fields = register ? ["name", "email", "password", "confirm"] : ["email", "password"];
  return <>
    <h1 className="topbar">{register ? "Create an account" : "Sign in"}</h1>
    <div className="auth-card">
      <form onSubmit={submit}>
        {fields.map(field => {
          const secret = field === "password" || field === "confirm";
          return <div key={field} className="form-group">
            <input id={field} name={field} type={secret ? "password" : field === "email" ? "email" : "text"}
              autoComplete={secret ? register ? "new-password" : "current-password" : field}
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
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!guest) api<Profile>("auth/me").then(setProfile).catch(err => setError(err.message));
  }, []);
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
    <main className="main">
      {guest ? <Auth /> : !profile ? <p role="status">{error || "Loading account?"}</p> :
        page === "dashboard" ? <Dashboard profile={profile} /> :
        <Account page={page} profile={profile} onProfile={setProfile} />}
    </main>
  </div>;
}

async function start() {
  if (guest) await import("../frontend/css/login.css");
  else if (page === "dashboard") await import("../frontend/css/dashboard.css");
  else await import("../frontend/css/account.css");
  createRoot(document.getElementById("root")!).render(<App />);
}
void start();
