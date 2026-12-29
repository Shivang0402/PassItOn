import express from "express";
import auth, { requireStaff, requireVerified } from "../middleware/auth.ts";
import * as desks from "../controllers/deskController.ts";
import * as appointments from "../controllers/appointmentController.ts";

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
export default router;
