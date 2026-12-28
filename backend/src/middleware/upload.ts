import { randomUUID } from "node:crypto";
import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { uploadPath } from "../config/paths.ts";
if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

const parseImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5, fieldSize: 16384 },
}).single("image");

const formats = [
  ["jpeg", "ffd8ff"], ["png", "89504e470d0a1a0a"],
  ["gif", "474946383761"], ["gif", "474946383961"],
];

export const upload: express.RequestHandler = (req, res, next) => {
  parseImage(req, res, async (error?: unknown) => {
    if (error) return res.status(400).json({ message: "Upload one image up to 5 MB." });
    if (!req.file) return next();
    const { buffer, mimetype } = req.file;
    const format = formats.find(([type, signature]) =>
      mimetype === "image/" + type && buffer.subarray(0, 8).toString("hex").startsWith(signature)
    );
    if (!format) return res.status(400).json({ message: "Use a JPEG, PNG or GIF image." });
    req.file.filename = randomUUID() + "." + format[0];
    const destination = path.join(uploadPath, req.file.filename);
    try {
      await fs.promises.writeFile(destination, buffer, { flag: "wx" });
      res.once("finish", () => {
        if (res.statusCode >= 400) fs.unlink(destination, () => {});
      });
      next();
    } catch (err) {
      next(err);
    }
  });
};
