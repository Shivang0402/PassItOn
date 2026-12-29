import path from "node:path";

const root = path.resolve(import.meta.dirname, "../../..");
export const uploadPath = path.join(root, "uploads");
export const staticPath = path.join(root, "frontend/static");
export const buildPath = path.join(root, "frontend/dist");
