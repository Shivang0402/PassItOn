import express from "express";
import auth, { requireStaff } from "../middleware/auth.ts";
import { directory, setRole } from "../controllers/staffController.ts";

const router = express.Router();
router.use(auth);
router.get("/", requireStaff("moderator", "admin"), directory);
router.put("/members/:id/role", requireStaff("admin"), setRole);
export default router;
