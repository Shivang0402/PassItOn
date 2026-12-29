import express from "express";
import { upload } from "../middleware/upload.ts";
import * as browse from "../controllers/catalogController.ts";
import * as itemController from "../controllers/itemController.ts";
import auth, { requireVerified } from "../middleware/auth.ts";

const router = express.Router();

router.param("id", (req, res, next, id) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ message: "Invalid item ID." });
  next();
});

router.use(auth);
router.get("/mine", browse.getMyItems);
router.use(requireVerified);
router.get("/", browse.getAllItems);
router.get("/claimed", browse.getClaimedItems);
router.get("/:id", browse.detail);
router.post("/", upload, itemController.createItem);
router.put("/:id", upload, itemController.updateItem);
router.put("/:id/claim", itemController.claimItem);

export default router;
