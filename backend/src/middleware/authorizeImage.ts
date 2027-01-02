import type { RequestHandler } from "express";
import Item from "../models/Item.ts";

export const authorizeImage: RequestHandler = async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const { id, role, verified, collegeId } = res.locals.user;
  const reviewer = role === "moderator" || role === "admin";
  if (
    !verified ||
    !/^\/[a-z0-9_.-]+$/i.test(req.path) ||
    !(await Item.exists({
      collegeId,
      $and: [{ $or: [{ imageUrl: "/uploads" + req.path }, { imageUrls: "/uploads" + req.path }] }],
      $or: [
        { owner: id },
        { claimedBy: id },
        { status: "available", moderationStatus: "approved" },
        ...(reviewer
          ? [
              {
                status: "available" as const,
                moderationStatus: { $in: ["pending" as const, null] },
              },
            ]
          : []),
      ],
    }))
  )
    return res.sendStatus(404);
  next();
};
