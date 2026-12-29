import { renderPage } from "../controllers/pageController.ts";
import express from "express";
import path from "path";
import auth from "../middleware/auth.ts";
import { authorizeImage } from "../middleware/authorizeImage.ts";
import { buildPath, staticPath, uploadPath } from "../config/paths.ts";

const pages = express.Router();
pages.use("/ui", express.static(path.join(buildPath, "ui")));
pages.get(/^\/pages\/(login|register|dashboard|account|list-item|my-listings|requests|exchanges|staff|about)\.html$/, renderPage);
pages.use(express.static(staticPath));
pages.use("/uploads", auth, authorizeImage, express.static(uploadPath));

export default pages;
