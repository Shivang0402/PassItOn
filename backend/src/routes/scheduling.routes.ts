import express from "express";
import auth, { requireStaff, requireVerified } from "../middleware/auth.ts";
import * as desks from "../controllers/deskController.ts";
import * as appointments from "../controllers/appointmentController.ts";

import * as handover from "../controllers/handoverController.ts";

const router = express.Router();
router.param("id", (_req, res, next, id) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.sendStatus(400);
  next();
});
const admin = requireStaff("admin");
router.get("/desks", auth, requireVerified, desks.list);
router.post("/desks", auth, admin, desks.create);
router.get("/desks/:id/slots", auth, requireVerified, desks.slots);
router.post("/desks/:id/slots", auth, admin, desks.publish);
router.get("/exchanges/:id/appointments", auth, requireVerified, appointments.read);
router.put("/exchanges/:id/availability", auth, requireVerified, appointments.propose);
router.post("/exchanges/:id/appointments", auth, requireVerified, appointments.book);
const staff = requireStaff("moderator", "admin");
router.get("/desks/:id/appointments", auth, staff, handover.deskAppointments);
router.get("/appointments/:id", auth, requireVerified, handover.summary);
router.post("/appointments/:id/pass", auth, requireVerified, handover.issuePass);
router.post("/appointments/:id/check-ins", auth, staff, handover.checkIn);
router.post("/appointments/:id/inspection", auth, requireVerified, handover.inspect);
router.post("/appointments/:id/payment", auth, requireVerified, handover.payment);
router.post("/appointments/:id/possession", auth, requireVerified, handover.possession);
router.post("/appointments/:id/close", auth, staff, handover.close);
router.post("/appointments/:id/no-show", auth, staff, handover.noShow);
export default router;
