import type { RequestHandler } from "express";
import Item from "../models/Item.ts";

export const authorizeImage: RequestHandler = async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (!/^\/[a-z0-9_.-]+$/i.test(req.path) || !await Item.exists({
    imageUrl: "/uploads" + req.path, collegeId: res.locals.user.collegeId,
  })) return res.sendStatus(404);
  next();
};
