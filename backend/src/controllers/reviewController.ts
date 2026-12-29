import * as notices from "../services/notifications.ts";
import type { Handler } from "../types/http.ts";
import User from "../models/User.ts";
import Item from "../models/Item.ts";

const membershipQueue = { isEmailVerified: true, verificationStatus: { $in: ["unverified" as const, "review" as const] } };
const listingQueue = { status: "available" as const, moderationStatus: { $in: ["pending" as const, null] } };

function cursor(after: unknown) {
  if (after === undefined) return {};
  if (typeof after !== "string" || !/^[a-f0-9]{24}$/i.test(after)) return null;
  return { $gt: after };
}

export const members: Handler = async (req, res) => {
  const page = cursor(req.query.after);
  if (!page) return res.status(400).json({ message: "Invalid cursor." });
  const { collegeId, id } = res.locals.user;
  const queue = await User.find({ collegeId, ...membershipQueue, _id: { ...page, $ne: id } })
    .select("name enrollmentNumber course graduationYear verificationStatus verificationRevision")
    .sort("_id").limit(50);
  return res.json(queue);
};

export const listings: Handler = async (req, res) => {
  const page = cursor(req.query.after);
  if (!page) return res.status(400).json({ message: "Invalid cursor." });
  const { collegeId, id } = res.locals.user;
  return res.json(await Item.find({ ...listingQueue, ...(req.query.after ? { _id: page } : {}), collegeId, owner: { $ne: id } })
    .sort("_id").limit(50));
};

function decision(body: Record<string, unknown>, id: string) {
  const { action, revision, reason } = body ?? {};
  if (!/^[a-f0-9]{24}$/i.test(id) || typeof revision !== "number" ||
      !Number.isSafeInteger(revision) || revision < 0) return null;
  // Records predating review have no stored revision.
  const version = revision === 0 ? { $in: [0, null] } : revision;
  if (action === "approve") return { revision, approved: true, reason: "", version };
  if (action === "reject" && typeof reason === "string" && reason.trim() && reason.length <= 500) {
    return { revision, approved: false, reason: reason.trim(), version };
  }
  return null;
}

export const reviewMember: Handler = async (req, res) => {
  const actor = res.locals.user;
  const result = decision(req.body, req.params.id);
  if (!result) return res.status(400).json({ message: "Invalid membership decision or revision." });
  if (actor.id === req.params.id.toLowerCase()) return res.sendStatus(403);
  try {
    const member = await User.findOneAndUpdate({
      ...membershipQueue, collegeId: actor.collegeId, _id: req.params.id,
      verificationRevision: result.version,
    }, { $push: { reviewHistory: {
      actor: actor.id, action: result.approved ? "verified" : "rejected",
      revision: result.revision, reason: result.reason,
    } }, $set: {
      verificationStatus: result.approved ? "verified" : "rejected",
      verificationMethod: "manual", verificationReason: result.reason, verifiedBy: actor.id,
    } }, { returnDocument: "after" }).select("verificationStatus");
    if (!member) return res.status(409).json({ message: "Membership unavailable for review." });
    await notices.membership(actor.collegeId, member._id, result.approved, result.reason);
    return res.json(member);
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    return res.status(409).json({ message: "Enrollment already verified at this college." });
  }
};

export const resubmit: Handler = async (_req, res) => {
  const { id, collegeId } = res.locals.user;
  const member = await User.findOneAndUpdate({ _id: id, collegeId, verificationStatus: "rejected" }, {
    $set: { verificationStatus: "review", verificationReason: "", verificationMethod: null },
    $push: { reviewHistory: { actor: id, action: "resubmitted" } },
    $inc: { verificationRevision: 1 }, $unset: { verifiedBy: 1 },
  }, { returnDocument: "after" }).select("verificationStatus");
  if (!member) return res.status(409).json({ message: "Only rejected memberships can be resubmitted." });
  return res.json(member);
};

export const reviewListing: Handler = async (req, res) => {
  const actor = res.locals.user;
  const result = decision(req.body, req.params.id);
  if (!result) return res.status(400).json({ message: "Invalid listing decision or revision." });
  const item = await Item.findOneAndUpdate({
    ...listingQueue, _id: req.params.id, collegeId: actor.collegeId,
    owner: { $ne: actor.id }, revision: result.version,
  }, { $push: { reviewHistory: {
    actor: actor.id, action: result.approved ? "approved" : "rejected",
    revision: result.revision, reason: result.reason,
  } }, $set: {
    moderationStatus: result.approved ? "approved" : "rejected",
    rejectionReason: result.reason, reviewedBy: actor.id,
  } }, { returnDocument: "after" }).select("moderationStatus revision owner title");
  if (!item) return res.status(409).json({ message: "Listing unavailable for review." });
  await notices.listing(actor.collegeId, item, result.approved, result.reason);
  return res.json({ _id: item._id, moderationStatus: item.moderationStatus, revision: item.revision });
};

export const history: Handler = async (req, res) => {
  const { kind, id } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.sendStatus(400);
  const filter = { _id: id, collegeId: res.locals.user.collegeId };
  const record = kind === "members" ? await User.findOne(filter).select("reviewHistory")
    : kind === "listings" ? await Item.findOne(filter).select("reviewHistory") : null;
  if (!record) return res.sendStatus(404);
  return res.json(record.reviewHistory ?? []);
};
