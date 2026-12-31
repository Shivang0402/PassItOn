import express from "express";
import auth from "../middleware/auth.ts";
import { count, list, mark } from "../controllers/notificationController.ts";

const router = express.Router();
router.use(auth);

router.get("/", list);
router.get("/count", count);
router.put("/:id/read", mark);
export default router;
