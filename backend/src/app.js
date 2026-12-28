const express = require("express");
const path = require("path");
const authRoutes = require("../routes/auth.routes.js");
const itemRoutes = require("../routes/item.routes.js");

const app = express();
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
// Keep the original pages usable until the first React build.
const web = path.join(__dirname, "../../web/dist");
if (require("node:fs").existsSync(path.join(web, "index.html"))) {
  app.use("/ui", express.static(path.join(web, "ui")));
  app.get(/^\/pages\/(login|register|dashboard|account|list-item|my-listings)\.html$/, (req, res) => {
    res.sendFile(path.join(web, "index.html"));
  });
}
app.use(express.static(path.join(__dirname, "../../frontend")));
app.use("/uploads", express.static(path.join(__dirname, "../../uploads")));
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);

app.get("/", (req, res) => {
  res.send("Hello World");
});

module.exports = app;
