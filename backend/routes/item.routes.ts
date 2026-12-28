import { randomUUID } from "node:crypto";
import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import * as itemController from "../controllers/itemController.ts";
import auth from "../middleware/auth.ts";

const uploadPath = path.join(import.meta.dirname, "../../uploads");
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

const upload: express.RequestHandler = (req, res, next) => {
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

const router = express.Router();

router.param("id", (req, res, next, id) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ message: "Invalid item ID." });
  next();
});

router.get("/", auth, itemController.getAllItems);
router.get("/mine", auth, itemController.getMyItems);
router.get("/claimed", auth, itemController.getClaimedItems);
router.post("/", auth, upload, itemController.createItem);
router.put("/:id", auth, upload, itemController.updateItem);
router.put("/:id/claim", auth, itemController.claimItem);

export default router;
