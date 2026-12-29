import express from "express";
import auth, { requireStaff } from "../middleware/auth.ts";
import { directory, setRole } from "../controllers/staffController.ts";
import * as review from "../controllers/reviewController.ts";
import * as issues from "../controllers/issueController.ts";

const router = express.Router();
router.use(auth);
router.get("/", requireStaff("moderator", "admin"), directory);
router.put("/members/:id/role", requireStaff("admin"), setRole);
router.get("/members/pending", requireStaff("admin"), review.members);
router.put("/members/:id/verification", requireStaff("admin"), review.reviewMember);
router.get("/listings/pending", requireStaff("moderator", "admin"), review.listings);
router.put("/listings/:id/review", requireStaff("moderator", "admin"), review.reviewListing);
router.get("/issues", requireStaff("moderator", "admin"), issues.queue);
router.put("/issues/:id/resolve", requireStaff("moderator", "admin"), issues.resolve);
router.get("/:kind/:id/history", requireStaff("admin"), review.history);
export default router;
