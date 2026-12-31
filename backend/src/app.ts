import express from "express";
import docs from "./routes/docs.routes.ts";
import pages from "./routes/page.routes.ts";
import authRoutes from "./routes/auth.routes.ts";
import itemRoutes from "./routes/item.routes.ts";
import scheduling from "./routes/scheduling.routes.ts";
import staffRoutes from "./routes/staff.routes.ts";
import notifications from "./routes/notifications.routes.ts";

const app = express();
app.use((_req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use(docs);
app.use(pages);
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
app.use("/api/staff", staffRoutes);
app.use("/api/notifications", notifications);
app.use("/api", scheduling);

export default app;
