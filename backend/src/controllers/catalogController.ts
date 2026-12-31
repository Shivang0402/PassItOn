import { Types } from "mongoose";
import Item from "../models/Item.ts";
import type { Handler } from "../types/http.ts";
import { isObjectId } from "../validation.ts";

const published = {
  status: "available",
  moderationStatus: "approved",
} as const;
const publicFields = "-claimedBy -claimedByName";

function searchFilter(collegeId: string, q: unknown) {
  const scope = { collegeId: new Types.ObjectId(collegeId), ...published };
  const term = String(q || "")
    .trim()
    .slice(0, 100);
  if (!term) return scope;
  // Treat search text as literal characters, even for terms like C++.
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(escaped, "i");
  return { ...scope, $or: [{ title: pattern }, { description: pattern }] };
}

// Count both price groups before filtering and paging the matching campus listings.
export const catalog: Handler = async (req, res) => {
  const { q, kind = "all", sort = "newest", page = "1" } = req.query;
  if (
    typeof page !== "string" ||
    !/^[1-9][0-9]{0,5}$/.test(page) ||
    (kind !== "all" && kind !== "free" && kind !== "paid") ||
    (sort !== "newest" && sort !== "low" && sort !== "high") ||
    (q !== undefined && typeof q !== "string")
  ) {
    return res.status(400).json({ message: "Check your search filters." });
  }
  const order: Record<string, 1 | -1> =
    sort === "newest"
      ? { _id: -1 }
      : { price: sort === "low" ? 1 : -1, _id: -1 };
  const [result] = await Item.aggregate([
    { $match: searchFilter(res.locals.user.collegeId, q) },
    {
      $project: {
        title: 1,
        description: 1,
        owner: 1,
        ownerName: 1,
        price: 1,
        imageUrl: 1,
        imageUrls: 1,
        condition: 1,
        createdAt: 1,
      },
    },
    {
      $facet: {
        counts: [
          {
            $group: {
              _id: null,
              all: { $sum: 1 },
              free: { $sum: { $cond: [{ $eq: ["$price", 0] }, 1, 0] } },
            },
          },
        ],
        items: [
          {
            $match:
              kind === "all" ? {} : { price: kind === "free" ? 0 : { $gt: 0 } },
          },
          { $sort: order },
          { $skip: (Number(page) - 1) * 24 },
          { $limit: 24 },
        ],
      },
    },
  ]);
  const { all = 0, free = 0 } = result.counts[0] ?? {};
  return res.json({
    items: result.items,
    counts: { all, free, paid: all - free },
  });
};

export const getAllItems: Handler = async (req, res) => {
  try {
    const query = Item.find(
      searchFilter(res.locals.user.collegeId, req.query.q),
    );
    if (req.query.before) {
      if (!isObjectId(req.query.before)) {
        return res.status(400).json({ message: "Invalid cursor." });
      }
      // Only return listings older than the last item on the previous page.
      query.lt("_id", req.query.before);
    }
    const items = await query.select(publicFields).sort({ _id: -1 }).limit(24);
    return res.json(items);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to load items." });
  }
};

export const detail: Handler = async (req, res) => {
  const item = await Item.findOne({
    _id: req.params.id,
    collegeId: res.locals.user.collegeId,
    ...published,
  }).select(publicFields);
  if (!item) return res.status(404).json({ message: "Item not found." });
  return res.json(item);
};

function personalItems(field: "owner" | "claimedBy", message: string): Handler {
  return async (_req, res) => {
    const { id, collegeId } = res.locals.user;
    try {
      const items = await Item.find({ collegeId, [field]: id }).sort({
        createdAt: -1,
      });
      return res.json(items);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ message });
    }
  };
}

export const getMyItems = personalItems(
  "owner",
  "Failed to load your listings.",
);
export const getClaimedItems = personalItems(
  "claimedBy",
  "Failed to load claimed items.",
);
