import { validAmount } from "../services/price.ts";
import { Types } from "mongoose";
import User from "../models/User.ts";
import { sendRequestNotice } from "../services/mail.ts";
import Item from "../models/Item.ts";
import type { Handler } from "../types/http.ts";
import { release } from "../services/reservations.ts";

const conflict = { message: "Request or listing changed. Refresh before trying again." };
const maxRequests = 500;
const day = 24 * 60 * 60 * 1000;

export const create: Handler = async (req, res) => {
  const { id, collegeId, name } = res.locals.user;
  const { revision, amount } = req.body ?? {};
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0) {
    return res.status(400).json({ message: "Supply the current listing revision." });
  }
  const filter = {
    _id: req.params.id, collegeId, moderationStatus: "approved" as const, status: "available" as const,
    revision: revision === 0 ? { $in: [0, null] } : revision,
  };
  const item = await Item.findOne(filter).select("owner price title");
  if (!item) return res.status(409).json(conflict);
  if (item.owner.equals(id)) return res.sendStatus(403);
  if (amount !== undefined && (item.price === 0 || !validAmount(amount))) {
    return res.status(400).json({ message: "Use a positive numeric offer for sales. Omit it for donations." });
  }

  const offered = amount === undefined ? item.price : amount;
  const requestId = new Types.ObjectId();
  const result = await Item.updateOne({
    ...filter, ["requests." + (maxRequests - 1)]: { $exists: false },
    requests: { $not: { $elemMatch: { buyer: id, revision } } },
  }, { $push: { requests: {
    _id: requestId, buyer: id, buyerName: name, revision, state: "open",
    offers: [{ author: id, amount: offered }],
  } } });
  if (!result.modifiedCount) return res.status(409).json(conflict);

  // Delivery is best effort. Only the successful write triggers a notice.
  void User.findOne({ _id: item.owner, collegeId, isEmailVerified: true, verificationStatus: "verified" })
    .select("email").lean()
    .then(seller => seller && sendRequestNotice(seller.email, item.title, offered))
    .catch(() => console.warn("Seller request notification failed", requestId.toString()));

  return res.status(201).json({ requestId, version: 1, amount: offered });
};

export const mine: Handler = async (req, res) => {
  const { id, collegeId } = res.locals.user;
  const { before } = req.query;
  if (before !== undefined && (typeof before !== "string" || !/^[a-f0-9]{24}$/i.test(before))) {
    return res.sendStatus(400);
  }
  const items = await Item.find({
    collegeId, ...(before ? { _id: { $lt: before } } : {}),
    $or: [{ owner: id, "requests.0": { $exists: true } }, { "requests.buyer": id }],
  }).select("owner title revision status expiresAt appointment._id +requests").sort("-_id").limit(25);
  return res.json(items.map(item => {
    const seller = item.owner.equals(id);
    const requests = (item.requests ?? []).filter(r => seller || r.buyer.equals(id)).map(r => {
      const current = r.revision === item.revision;
      const state = r.state !== "open" ? r.state : !current || item.status === "received" ? "closed"
        : item.status === "available" ? "open" : "standby";
      return { ...r.toObject(), state, version: r.offers.length,
        frozen: state === "accepted" && item.status === "frozen",
        expiresAt: state === "accepted" && item.status === "claimed" ? item.expiresAt : undefined,
        appointmentId: state === "accepted" || state === "completed" ? item.appointment?._id : undefined };
    });
    // A buyer must never see the text of an unapproved replacement revision.
    return { itemId: item._id, seller, title: seller || requests.some(r => r.revision === item.revision)
      ? item.title : undefined, requests };
  }));
};

export const respond: Handler = async (req, res) => {
  const { id, collegeId } = res.locals.user;
  const { action, version, amount } = req.body ?? {};
  const { requestId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(requestId) || typeof version !== "number" ||
      !Number.isInteger(version) || version < 1 || version > 5 ||
      typeof action !== "string" || !["counter", "accept", "decline", "withdraw", "cancel"].includes(action) || (action !== "counter" && amount !== undefined)) {
    return res.status(400).json({ message: "Invalid request action or offer version." });
  }
  const scope = { _id: req.params.id, collegeId, moderationStatus: "approved" as const };
  const item = await Item.findOne(scope).select("+requests");
  const request = item?.requests?.id(requestId);
  if (!item || !request || (!item.owner.equals(id) && !request.buyer.equals(id))) return res.sendStatus(404);
  const last = request.offers.at(-1);
  if (!last || request.offers.length !== version || request.revision !== item.revision) {
    return res.status(409).json(conflict);
  }
  const now = new Date();
  if (action === "cancel") {
    if (!item.reservationId?.equals(requestId) || !(await release(item.id, collegeId, requestId, "cancelled", now)).modifiedCount) {
      return res.status(409).json(conflict);
    }
    return res.json({ state: "cancelled" });
  }
  if (request.state !== "open") return res.status(409).json(conflict);
  if (action === "withdraw" && !request.buyer.equals(id)) return res.sendStatus(403);
  if (action === "decline" && !item.owner.equals(id)) return res.sendStatus(403);
  if ((action === "counter" || action === "accept") && last.author.equals(id)) return res.sendStatus(403);

  const filter = {
    ...scope, status: "available" as const,
    revision: item.revision === 0 ? { $in: [0, null] } : item.revision,
    requests: { $elemMatch: { _id: request._id, state: "open" as const, offers: { $size: version } } },
  };
  if (action === "counter") {
    if (!item.price || !validAmount(amount) || amount === last.amount) return res.sendStatus(400);
    if (version >= 5) return res.status(409).json({ message: "Counteroffer limit reached." });
    const result = await Item.updateOne(filter, {
      $push: { "requests.$.offers": { author: id, amount, at: now } },
    });
    if (!result.modifiedCount) return res.status(409).json(conflict);
    return res.json({ state: "open", version: version + 1, amount });
  }
  if (action === "accept") {
    const expiresAt = new Date(now.getTime() + day);
    const result = await Item.updateOne(filter, { $set: {
      status: "claimed", claimedBy: request.buyer, claimedByName: request.buyerName,
      agreedPrice: last.amount, reservationId: request._id, expiresAt,
      "requests.$.state": "accepted", "requests.$.acceptedAt": now,
    } });
    if (!result.modifiedCount) return res.status(409).json(conflict);
    return res.json({ state: "accepted", agreedPrice: last.amount, expiresAt });
  }
  const state = action === "withdraw" ? "withdrawn" : "declined";
  const result = await Item.updateOne({
    ...filter, status: { $in: ["claimed", "available", "frozen"] },
  }, { $set: { "requests.$.state": state, "requests.$.endedAt": now } });
  if (!result.modifiedCount) return res.status(409).json(conflict);
  return res.json({ state });
};
