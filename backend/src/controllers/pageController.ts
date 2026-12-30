import type { RequestHandler } from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { buildPath } from "../config/paths.ts";

export const renderPage: RequestHandler = (_req, res) => {
  const index = path.join(buildPath, "index.html");
  if (!existsSync(index))
    return res.status(503).send("Build the React app in frontend first.");
  res.sendFile(index);
};
