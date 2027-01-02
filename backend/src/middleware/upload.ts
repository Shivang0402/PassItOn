import { randomUUID } from "node:crypto";
import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { uploadPath } from "../config/paths.ts";
import { useCloudinary, uploadPhoto, removePhoto } from "../services/cloudinary.ts";

if (!useCloudinary && !fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

const parseImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 6, fields: 8, fieldSize: 16384 },
}).array("image", 6);

const formats = [
  ["jpeg", "ffd8ff"],
  ["png", "89504e470d0a1a0a"],
  ["gif", "474946383761"],
  ["gif", "474946383961"],
];

export const upload: express.RequestHandler = (req, res, next) => {
  parseImage(req, res, async (error?: unknown) => {
    if (error) return res.status(400).json({ message: "Choose up to six photos, 5 MB each." });
    if (!Array.isArray(req.files) || !req.files.length) return next();
    for (const file of req.files) {
      const format = formats.find(
        ([type, signature]) =>
          file.mimetype === "image/" + type &&
          file.buffer.subarray(0, 8).toString("hex").startsWith(signature),
      );
      if (!format) return res.status(400).json({ message: "Use JPEG, PNG or GIF photos." });
      file.filename = useCloudinary
        ? "passiton_" + randomUUID() + "." + (format[0] === "jpeg" ? "jpg" : format[0])
        : randomUUID() + "." + format[0];
    }
    const written: string[] = [];
    const cleanup = () =>
      written.forEach((name) => {
        if (useCloudinary) void removePhoto("/uploads/" + name);
        else fs.unlink(path.join(uploadPath, name), () => {});
      });
    try {
      for (const file of req.files) {
        if (useCloudinary) await uploadPhoto(file);
        else
          await fs.promises.writeFile(path.join(uploadPath, file.filename), file.buffer, {
            flag: "wx",
          });
        written.push(file.filename);
      }
      res.once("finish", () => {
        if (res.statusCode >= 400) cleanup();
      });
      next();
    } catch (err) {
      cleanup();
      if (!useCloudinary) return next(err);
      console.warn("Cloudinary upload failed", err instanceof Error ? err.message : "");
      res.status(502).json({ message: "Could not upload photos. Please try again." });
    }
  });
};
