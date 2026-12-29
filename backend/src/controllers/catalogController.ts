import { type Handler } from "../types/http.ts";
import { Types } from "mongoose";
import Item from "../models/Item.ts";

export const getAllItems: Handler = async (req, res) => {
  try {
    const query = Item.find({ collegeId: res.locals.user.collegeId, status: "available", moderationStatus: "approved" });
    const term = String(req.query.q || "").trim().slice(0, 100);
    if (term) {
      // Treat search text as literal characters, even for terms like C++.
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(escaped, "i");
      query.or([{ title: pattern }, { description: pattern }, { ownerName: pattern }]);
    }
    if (req.query.before) {
      if (typeof req.query.before !== "string" || !/^[a-f0-9]{24}$/i.test(req.query.before)) {
        return res.status(400).json({ message: "Invalid cursor." });
      }
      // Only return listings older than the last item on the previous page.
      query.lt("_id", new Types.ObjectId(req.query.before));
    }
    const items = await query.select("-claimedBy -claimedByName")
      .sort({ _id: -1 }).limit(24);
    return res.json(items);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to load items." });
  }
};

export const detail: Handler = async (req, res) => {
  const item = await Item.findOne({
    _id: req.params.id, collegeId: res.locals.user.collegeId,
    status: "available", moderationStatus: "approved",
  }).select("-claimedBy -claimedByName");
  if (!item) return res.status(404).json({ message: "Item not found." });
  return res.json(item);
};

export const getMyItems: Handler = async (req, res) => {
  try {
    const items = await Item.find({ collegeId: res.locals.user.collegeId, owner: res.locals.user.id }).sort({
      createdAt: -1,
    });
    return res.json(items);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to load your listings." });
  }
};

export const getClaimedItems: Handler = async (req, res) => {
  try {
    const items = await Item.find({ collegeId: res.locals.user.collegeId, claimedBy: res.locals.user.id }).sort({
      createdAt: -1,
    });
    return res.json(items);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to load claimed items." });
  }
};
