import { createRoot } from "react-dom/client";
import { App, guest, page } from "./App";
import "../static/css/common.css";

async function start() {
  // Discard the retired bearer token when upgrading to cookie sessions.
  localStorage.removeItem("passiton_token");
  if (guest) await import("./styles/login.css");
  else if (page === "dashboard") await import("./styles/dashboard.css");
  else await import("./styles/account.css");
  const root = document.getElementById("root");
  if (!root) throw new Error("Missing root element.");
  createRoot(root).render(<App />);
}
void start();
