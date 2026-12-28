import express from "express";
import { upload } from "../middleware/upload.ts";
import * as browse from "../controllers/catalogController.ts";
import * as itemController from "../controllers/itemController.ts";
import auth from "../middleware/auth.ts";

const router = express.Router();

router.param("id", (req, res, next, id) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ message: "Invalid item ID." });
  next();
});

router.get("/", auth, browse.getAllItems);
router.get("/mine", auth, browse.getMyItems);
router.get("/claimed", auth, browse.getClaimedItems);
router.post("/", auth, upload, itemController.createItem);
router.put("/:id", auth, upload, itemController.updateItem);
router.put("/:id/claim", auth, itemController.claimItem);

export default router;
