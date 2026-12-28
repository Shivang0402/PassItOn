const express = require("express");
const path = require("path");
const authRoutes = require("../routes/auth.routes.js");
const itemRoutes = require("../routes/item.routes.js");

const app = express();
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.static(path.join(__dirname, "../../frontend")));
app.use("/uploads", express.static(path.join(__dirname, "../../uploads")));
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);

app.get("/", (req, res) => {
  res.send("Hello World");
});

module.exports = app;
