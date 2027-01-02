import * as records from "../controllers/recordsController.ts";
import { demoCollege } from "../services/demo.ts";
import express from "express";
import auth, { requireAdmin, requireStaff } from "../middleware/auth.ts";
import { directory, setRole } from "../controllers/staffController.ts";
import * as review from "../controllers/reviewController.ts";
import * as issues from "../controllers/issueController.ts";

const router = express.Router();
router.use(auth);
router.use(["/members", "/records"], (req, res, next) => {
  if (res.locals.user.collegeId === demoCollege && req.method !== "GET") {
    return res
      .status(403)
      .json({ message: "Student records and roles are read-only in the shared demo." });
  }
  next();
});

router.get("/", requireStaff, directory);
router.put("/members/:id/role", requireAdmin, setRole);
router.get("/records", requireAdmin, records.list);
router.get("/records/events", requireAdmin, records.events);
router.post("/records", requireAdmin, records.save);
router.put("/records/:id", requireAdmin, records.save);
router.post("/records/preview", requireAdmin, records.upload, records.batch);
router.post("/records/import", requireAdmin, records.upload, records.batch);
router.get("/listings/pending", requireStaff, review.listings);
router.put("/listings/:id/review", requireStaff, review.reviewListing);
router.get("/issues", requireStaff, issues.queue);
router.put("/issues/:id/resolve", requireStaff, issues.resolve);
router.get("/:kind/:id/history", requireAdmin, review.history);

export default router;
