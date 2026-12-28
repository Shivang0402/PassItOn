import { existsSync } from "node:fs";
import express from "express";
import path from "path";
import auth from "../middleware/auth.ts";
import Item from "../models/Item.ts";
import authRoutes from "../routes/auth.routes.ts";
import itemRoutes from "../routes/item.routes.ts";

const app = express();
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
// Never fall back to the retired password forms.
const web = path.join(import.meta.dirname, "../../web/dist");
app.use("/ui", express.static(path.join(web, "ui")));
app.get(/^\/pages\/(login|register|dashboard|account|list-item|my-listings)\.html$/, (req, res) => {
  if (!existsSync(path.join(web, "index.html"))) return res.status(503).send("Build the React app in web first.");
  res.sendFile(path.join(web, "index.html"));
});
app.use(express.static(path.join(import.meta.dirname, "../../frontend")));
app.use("/uploads", auth, async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (!/^\/[a-z0-9_.-]+$/i.test(req.path) || !await Item.exists({
    imageUrl: "/uploads" + req.path, collegeId: res.locals.user.collegeId,
  })) return res.sendStatus(404);
  next();
}, express.static(path.join(import.meta.dirname, "../../uploads")));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET" && req.get("X-PassItOn") !== "1") {
    return res.status(403).json({ message: "Missing request header." });
  }
  next();
});
app.use(express.json({ limit: "16kb" }));
app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);

app.get("/", (req, res) => {
  res.send("Hello World");
});

export default app;
