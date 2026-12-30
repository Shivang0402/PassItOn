import express from "express";
import * as appointments from "../controllers/appointmentController.ts";
import * as desks from "../controllers/deskController.ts";
import * as handover from "../controllers/handoverController.ts";
import * as issues from "../controllers/issueController.ts";
import auth, {
  requireAdmin,
  requireStaff,
  requireVerified,
} from "../middleware/auth.ts";
import { isObjectId } from "../validation.ts";

const router = express.Router();
router.param("id", (_req, res, next, id) => {
  if (!isObjectId(id)) return res.sendStatus(400);
  next();
});

router.get("/desks", auth, requireVerified, desks.list);
router.post("/desks", auth, requireAdmin, desks.create);
router.get("/desks/:id/slots", auth, requireVerified, desks.slots);
router.post("/desks/:id/slots", auth, requireAdmin, desks.publish);
router.get(
  "/desks/:id/appointments",
  auth,
  requireStaff,
  handover.deskAppointments,
);

router.post("/exchanges/:id/issues", auth, requireVerified, issues.report);
router.get("/exchanges/:id/issues", auth, requireVerified, issues.history);
router.get(
  "/exchanges/:id/appointments",
  auth,
  requireVerified,
  appointments.read,
);
router.put(
  "/exchanges/:id/availability",
  auth,
  requireVerified,
  appointments.propose,
);
router.post(
  "/exchanges/:id/appointments",
  auth,
  requireVerified,
  appointments.book,
);

router.get("/appointments/:id", auth, requireVerified, handover.summary);
router.post(
  "/appointments/:id/pass",
  auth,
  requireVerified,
  handover.issuePass,
);
router.post(
  "/appointments/:id/check-ins",
  auth,
  requireStaff,
  handover.checkIn,
);
router.post(
  "/appointments/:id/inspection",
  auth,
  requireVerified,
  handover.inspect,
);
router.post(
  "/appointments/:id/payment",
  auth,
  requireVerified,
  handover.payment,
);
router.post(
  "/appointments/:id/possession",
  auth,
  requireVerified,
  handover.possession,
);
router.post("/appointments/:id/close", auth, requireStaff, handover.close);
router.post("/appointments/:id/no-show", auth, requireStaff, handover.noShow);

export default router;
