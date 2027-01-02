import Notification from "../models/Notification.ts";
import { pages } from "../config/notificationPages.ts";
import type { Handler } from "../types/http.ts";
import { isObjectId } from "../validation.ts";

const pageSize = 15;

function scope(user: { id: string; collegeId: string; role: string }) {
  return {
    recipient: user.id,
    collegeId: user.collegeId,
    ...(user.role === "student" && { page: { $ne: "Staff issues" } }),
  };
}

export const count: Handler = async (_req, res) => {
  const unread = await Notification.countDocuments({ ...scope(res.locals.user), read: false });
  res.json({ unread });
};

export const list: Handler = async (req, res) => {
  const { before, unread } = req.query;
  if ((before !== undefined && !isObjectId(before)) || (unread !== undefined && unread !== "1"))
    return res.sendStatus(400);
  const rows = await Notification.find({
    ...scope(res.locals.user),
    ...(unread && { read: false }),
    ...(before && { _id: { $lt: before } }),
  })
    .select("heading text details page read createdAt")
    .sort({ _id: -1 })
    .limit(pageSize + 1)
    .lean();
  res.json({
    more: rows.length > pageSize,
    items: rows
      .slice(0, pageSize)
      .map((row) => ({ ...row, path: pages[row.page as keyof typeof pages] })),
  });
};

export const mark: Handler = async (req, res) => {
  const { id } = req.params;
  if (id !== "all" && !isObjectId(id)) return res.sendStatus(400);
  const filter = scope(res.locals.user);
  if (id === "all") {
    await Notification.updateMany({ ...filter, read: false }, { $set: { read: true } });
  } else {
    const result = await Notification.updateOne({ ...filter, _id: id }, { $set: { read: true } });
    if (!result.matchedCount) return res.sendStatus(404);
  }
  res.json({ ok: true });
};
