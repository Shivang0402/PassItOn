import express from "express";
import auth, { requireAdmin, requireStaff } from "../middleware/auth.ts";
import { directory, setRole } from "../controllers/staffController.ts";
import * as review from "../controllers/reviewController.ts";
import * as issues from "../controllers/issueController.ts";

const router = express.Router();
router.use(auth);

router.get("/", requireStaff, directory);
router.put("/members/:id/role", requireAdmin, setRole);
router.get("/members/pending", requireAdmin, review.members);
router.put("/members/:id/verification", requireAdmin, review.reviewMember);
router.get("/listings/pending", requireStaff, review.listings);
router.put("/listings/:id/review", requireStaff, review.reviewListing);
router.get("/issues", requireStaff, issues.queue);
router.put("/issues/:id/resolve", requireStaff, issues.resolve);
router.get("/:kind/:id/history", requireAdmin, review.history);

export default router;
