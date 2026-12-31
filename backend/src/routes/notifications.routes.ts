import express from "express";
import auth from "../middleware/auth.ts";
import Notification from "../models/Notification.ts";
import { pages } from "../services/emailTemplate.ts";
import type { Handler } from "../types/http.ts";

const router = express.Router();
router.use(auth);

function scope(user: { id: string; collegeId: string; role: string }) {
  return {
    recipient: user.id, collegeId: user.collegeId,
    ...(user.role === "student" && { page: { $ne: "Staff issues" } }),
  };
}

const count: Handler = async (_req, res) => {
  const unread = await Notification.countDocuments({ ...scope(res.locals.user), read: false });
  res.json({ unread });
};

const valid = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
const list: Handler = async (req, res) => {
  const { before, unread } = req.query;
  if ((before !== undefined && !valid(before)) || (unread !== undefined && unread !== "1"))
    return res.sendStatus(400);
  const rows = await Notification.find({
    ...scope(res.locals.user),
    ...(unread && { read: false }),
    ...(before && { _id: { $lt: before } }),
  }).select("heading text details page read createdAt").sort({ _id: -1 }).limit(16).lean();
  res.json({
    more: rows.length > 15,
    items: rows.slice(0, 15).map(row => ({ ...row, path: pages[row.page as keyof typeof pages] })),
  });
};

const mark: Handler = async (req, res) => {
  const { id } = req.params;
  if (id !== "all" && !valid(id)) return res.sendStatus(400);
  const filter = scope(res.locals.user);
  if (id === "all") {
    await Notification.updateMany({ ...filter, read: false }, { $set: { read: true } });
  } else {
    const result = await Notification.updateOne({ ...filter, _id: id }, { $set: { read: true } });
    if (!result.matchedCount) return res.sendStatus(404);
  }
  res.json({ ok: true });
};

router.get("/", list);
router.get("/count", count);
router.put("/:id/read", mark);
export default router;
