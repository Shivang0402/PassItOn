import Item from "../models/Item.ts";
import type { Handler } from "../types/http.ts";
import { isObjectId } from "../validation.ts";

const published = { status: "available", moderationStatus: "approved" } as const;
const publicFields = "-claimedBy -claimedByName";

export const getAllItems: Handler = async (req, res) => {
  try {
    const query = Item.find({ collegeId: res.locals.user.collegeId, ...published });
    const term = String(req.query.q || "").trim().slice(0, 100);
    if (term) {
      // Treat search text as literal characters, even for terms like C++.
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(escaped, "i");
      query.or([{ title: pattern }, { description: pattern }, { ownerName: pattern }]);
    }
    if (req.query.before) {
      if (!isObjectId(req.query.before)) {
        return res.status(400).json({ message: "Invalid cursor." });
      }
      // Only return listings older than the last item on the previous page.
      query.lt("_id", req.query.before);
    }
    const items = await query.select(publicFields)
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
    ...published,
  }).select(publicFields);
  if (!item) return res.status(404).json({ message: "Item not found." });
  return res.json(item);
};

function personalItems(field: "owner" | "claimedBy", message: string): Handler {
  return async (_req, res) => {
    const { id, collegeId } = res.locals.user;
    try {
      const items = await Item.find({ collegeId, [field]: id }).sort({ createdAt: -1 });
      return res.json(items);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ message });
    }
  };
}

export const getMyItems = personalItems("owner", "Failed to load your listings.");
export const getClaimedItems = personalItems("claimedBy", "Failed to load claimed items.");
