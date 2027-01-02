import express from "express";
import * as browse from "../controllers/catalogController.ts";
import * as itemController from "../controllers/itemController.ts";
import * as requests from "../controllers/requestController.ts";
import auth, { requireVerified } from "../middleware/auth.ts";
import { upload } from "../middleware/upload.ts";
import { isObjectId } from "../validation.ts";

const router = express.Router();

router.param("id", (_req, res, next, id) => {
  if (!isObjectId(id)) return res.status(400).json({ message: "Invalid item ID." });
  next();
});

router.use(auth);
router.get("/mine", browse.getMyItems);
router.use(requireVerified);
router.get("/", browse.getAllItems);
router.get("/catalog", browse.catalog);
router.get("/claimed", browse.getClaimedItems);
router.get("/requests", requests.mine);
router.get("/:id", browse.detail);
router.post("/", upload, itemController.createItem);
router.put("/:id", upload, itemController.updateItem);
router.post("/:id/requests", requests.create);
router.put("/:id/requests/:requestId", requests.respond);
router.put("/:id/claim", (_req, res) =>
  res.status(410).json({ message: "Submit a request instead." }),
);

export default router;
