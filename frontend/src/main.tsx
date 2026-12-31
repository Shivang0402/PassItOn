import { createRoot } from "react-dom/client";
import { App } from "./App";
import "../static/css/common.css";
import "./styles/base.css";
import "./styles/exchange.css";
import "./styles/login.css";
import "./styles/navigation.css";
import "./styles/workspace.css";
import "./styles/catalog.css";
import "./styles/account.css";

localStorage.removeItem("passiton_token");
createRoot(document.getElementById("root")!).render(<App />);
