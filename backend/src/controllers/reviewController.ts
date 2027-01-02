import Item from "../models/Item.ts";
import User from "../models/User.ts";
import * as notices from "../services/notifications.ts";
import type { Handler } from "../types/http.ts";
import { isObjectId, isRevision, matchRevision } from "../validation.ts";

const listingQueue = {
  status: "available" as const,
  moderationStatus: { $in: ["pending" as const, null] },
};

function cursor(after: unknown) {
  if (after === undefined) return {};
  if (!isObjectId(after)) return null;
  return { $gt: after };
}

export const listings: Handler = async (req, res) => {
  const page = cursor(req.query.after);
  if (!page) return res.status(400).json({ message: "Invalid cursor." });
  const { collegeId, id } = res.locals.user;
  return res.json(
    await Item.find({
      ...listingQueue,
      ...(req.query.after ? { _id: page } : {}),
      collegeId,
      owner: { $ne: id },
    })
      .sort("_id")
      .limit(50),
  );
};

function decision(body: Record<string, unknown>, id: string) {
  const { action, revision, reason } = body ?? {};
  if (!isObjectId(id) || !isRevision(revision)) return null;
  const version = matchRevision(revision);
  if (action === "approve") return { revision, approved: true, reason: "", version };
  if (action === "reject" && typeof reason === "string" && reason.trim() && reason.length <= 500) {
    return { revision, approved: false, reason: reason.trim(), version };
  }
  return null;
}

export const reviewListing: Handler = async (req, res) => {
  const actor = res.locals.user;
  const result = decision(req.body, req.params.id);
  if (!result) return res.status(400).json({ message: "Invalid listing decision or revision." });
  const item = await Item.findOneAndUpdate(
    {
      ...listingQueue,
      _id: req.params.id,
      collegeId: actor.collegeId,
      owner: { $ne: actor.id },
      revision: result.version,
    },
    {
      $push: {
        reviewHistory: {
          actor: actor.id,
          action: result.approved ? "approved" : "rejected",
          revision: result.revision,
          reason: result.reason,
        },
      },
      $set: {
        moderationStatus: result.approved ? "approved" : "rejected",
        rejectionReason: result.reason,
        reviewedBy: actor.id,
      },
    },
    { returnDocument: "after" },
  ).select("moderationStatus revision owner title");
  if (!item) return res.status(409).json({ message: "Listing unavailable for review." });
  await notices.listing(actor.collegeId, item, result.approved, result.reason);
  return res.json({
    _id: item._id,
    moderationStatus: item.moderationStatus,
    revision: item.revision,
  });
};

export const history: Handler = async (req, res) => {
  const { kind, id } = req.params;
  if (!isObjectId(id)) return res.sendStatus(400);
  const filter = { _id: id, collegeId: res.locals.user.collegeId };
  const record =
    kind === "members"
      ? await User.findOne(filter).select("reviewHistory")
      : kind === "listings"
        ? await Item.findOne(filter).select("reviewHistory")
        : null;
  if (!record) return res.sendStatus(404);
  return res.json(record.reviewHistory ?? []);
};
