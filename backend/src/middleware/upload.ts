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
  limits: { fileSize: 5 * 1024 * 1024, files: 6, fields: 8, fieldSize: 16384 },
}).array("image", 6);

const formats = [
  ["jpeg", "ffd8ff"], ["png", "89504e470d0a1a0a"],
  ["gif", "474946383761"], ["gif", "474946383961"],
];

export const upload: express.RequestHandler = (req, res, next) => {
  parseImage(req, res, async (error?: unknown) => {
    if (error) return res.status(400).json({ message: "Choose up to six photos, 5 MB each." });
    if (!Array.isArray(req.files) || !req.files.length) return next();
    for (const file of req.files) {
      const format = formats.find(([type, signature]) =>
        file.mimetype === "image/" + type && file.buffer.subarray(0, 8).toString("hex").startsWith(signature)
      );
      if (!format) return res.status(400).json({ message: "Use JPEG, PNG or GIF photos." });
      file.filename = randomUUID() + "." + format[0];
    }
    const written: string[] = [];
    const cleanup = () => written.forEach(file => fs.unlink(file, () => {}));
    try {
      for (const file of req.files) {
        const destination = path.join(uploadPath, file.filename);
        await fs.promises.writeFile(destination, file.buffer, { flag: "wx" });
        written.push(destination);
      }
      res.once("finish", () => {
        if (res.statusCode >= 400) cleanup();
      });
      next();
    } catch (err) {
      cleanup();
      next(err);
    }
  });
};
