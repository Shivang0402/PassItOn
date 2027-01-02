import { renderPage } from "../controllers/pageController.ts";
import express from "express";
import path from "path";
import auth from "../middleware/auth.ts";
import { serveCloudPhoto } from "../services/cloudinary.ts";
import { authorizeImage } from "../middleware/authorizeImage.ts";
import { buildPath, staticPath, uploadPath } from "../config/paths.ts";

const pages = express.Router();
pages.use("/ui", express.static(path.join(buildPath, "ui")));
pages.get(
  /^\/pages\/(login|register|dashboard|account|list-item|my-listings|requests|exchanges|staff|about|privacy)\.html$/,
  renderPage,
);
pages.use(express.static(staticPath));
pages.use("/uploads", auth, authorizeImage, serveCloudPhoto, express.static(uploadPath));
pages.get(/^(?!\/(?:api|uploads|ui|assets|css|js)(?:\/|$)).*/, (req, res, next) => {
  if (!req.get("accept")?.includes("text/html")) return next();
  res.status(404).sendFile(path.join(staticPath, "404.html"));
});

export default pages;
