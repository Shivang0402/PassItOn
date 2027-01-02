import express from "express";
import path from "node:path";

const docs = express.Router();
const root = path.resolve(import.meta.dirname, "../../docs");
docs.get("/openapi.json", (_req, res) => res.sendFile(path.join(root, "openapi.json")));
docs.get("/docs", (_req, res) => res.sendFile(path.join(root, "index.html")));
docs.use(
  "/docs/assets",
  express.static(path.join(root, "node_modules/swagger-ui-dist"), { index: false }),
);

export default docs;
