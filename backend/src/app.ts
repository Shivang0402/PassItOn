import { existsSync } from "node:fs";
import express from "express";
import path from "path";
import authRoutes from "../routes/auth.routes.ts";
import itemRoutes from "../routes/item.routes.ts";

const app = express();
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
// Keep the original pages usable until the first React build.
const web = path.join(import.meta.dirname, "../../web/dist");
if (existsSync(path.join(web, "index.html"))) {
  app.use("/ui", express.static(path.join(web, "ui")));
  app.get(/^\/pages\/(login|register|dashboard|account|list-item|my-listings)\.html$/, (req, res) => {
    res.sendFile(path.join(web, "index.html"));
  });
}
app.use(express.static(path.join(import.meta.dirname, "../../frontend")));
app.use("/uploads", express.static(path.join(import.meta.dirname, "../../uploads")));
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);

app.get("/", (req, res) => {
  res.send("Hello World");
});

export default app;
