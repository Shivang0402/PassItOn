import { Types } from "mongoose";
import Item from "../models/Item.ts";
import * as notices from "../services/notifications.ts";
import { release, schedulingDeadline } from "../services/reservations.ts";
import type { Handler } from "../types/http.ts";
import {
  isObjectId,
  isRevision,
  matchRevision,
  validAmount,
} from "../validation.ts";

const conflict = {
  message: "Request or listing changed. Refresh before trying again.",
};
const maxRequests = 500;
const maxOfferVersion = 5; // Initial offer plus two counters per participant.

export const create: Handler = async (req, res) => {
  const { id, collegeId, name } = res.locals.user;
  const { revision, amount } = req.body ?? {};
  if (!isRevision(revision)) {
    return res
      .status(400)
      .json({ message: "Supply the current listing revision." });
  }
  const filter = {
    _id: req.params.id,
    collegeId,
    moderationStatus: "approved" as const,
    status: "available" as const,
    revision: matchRevision(revision),
  };
  const item = await Item.findOne(filter).select("owner price title");
  if (!item) return res.status(409).json(conflict);
  if (item.owner.equals(id)) return res.sendStatus(403);
  if (amount !== undefined && (item.price === 0 || !validAmount(amount))) {
    return res
      .status(400)
      .json({
        message:
          "Use a positive numeric offer for sales. Omit it for donations.",
      });
  }

  const offered = amount === undefined ? item.price : amount;
  const requestId = new Types.ObjectId();
  const result = await Item.updateOne(
    {
      ...filter,
      ["requests." + (maxRequests - 1)]: { $exists: false },
      requests: { $not: { $elemMatch: { buyer: id, revision } } },
    },
    {
      $push: {
        requests: {
          _id: requestId,
          buyer: id,
          buyerName: name,
          revision,
          state: "open",
          offers: [{ author: id, amount: offered }],
        },
      },
    },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);

  await notices.request(collegeId, item, offered);
  return res.status(201).json({ requestId, version: 1, amount: offered });
};

export const mine: Handler = async (req, res) => {
  const { id, collegeId } = res.locals.user;
  const { before } = req.query;
  if (before !== undefined && !isObjectId(before)) {
    return res.sendStatus(400);
  }
  const items = await Item.find({
    collegeId,
    ...(before ? { _id: { $lt: before } } : {}),
    $or: [
      { owner: id, "requests.0": { $exists: true } },
      { "requests.buyer": id },
    ],
  })
    .select(
      "owner title imageUrl revision status expiresAt appointment._id +requests",
    )
    .sort("-_id")
    .limit(25);
  return res.json(
    items.map((item) => {
      const seller = item.owner.equals(id);
      const visible = (item.requests ?? []).filter(
        (r) => seller || r.buyer.equals(id),
      );
      const requests = visible.map((r) => {
        const current = r.revision === item.revision;
        let state: string = r.state;
        if (state === "open") {
          if (!current || item.status === "received") state = "closed";
          else if (item.status !== "available") state = "standby";
        }
        return {
          ...r.toObject(),
          state,
          version: r.offers.length,
          frozen: state === "accepted" && item.status === "frozen",
          expiresAt:
            state === "accepted" && item.status === "claimed"
              ? item.expiresAt
              : undefined,
          appointmentId:
            state === "accepted" || state === "completed"
              ? item.appointment?._id
              : undefined,
        };
      });
      // A buyer must never see the text of an unapproved replacement revision.
      const showTitle =
        seller || visible.some((r) => r.revision === item.revision);
      return {
        itemId: item._id,
        seller,
        title: showTitle ? item.title : undefined,
        imageUrl: showTitle ? item.imageUrl : undefined,
        requests,
      };
    }),
  );
};

export const respond: Handler = async (req, res) => {
  const { id, collegeId } = res.locals.user;
  const { action, version, amount } = req.body ?? {};
  const { requestId } = req.params;
  if (
    !isObjectId(requestId) ||
    typeof version !== "number" ||
    !Number.isInteger(version) ||
    version < 1 ||
    version > maxOfferVersion ||
    typeof action !== "string" ||
    !["counter", "accept", "decline", "withdraw", "cancel"].includes(action) ||
    (action !== "counter" && amount !== undefined)
  ) {
    return res
      .status(400)
      .json({ message: "Invalid request action or offer version." });
  }
  const scope = {
    _id: req.params.id,
    collegeId,
    moderationStatus: "approved" as const,
  };
  const item = await Item.findOne(scope).select("+requests");
  const request = item?.requests?.id(requestId);
  if (
    !item ||
    !request ||
    (!item.owner.equals(id) && !request.buyer.equals(id))
  )
    return res.sendStatus(404);
  const last = request.offers.at(-1);
  if (
    !last ||
    request.offers.length !== version ||
    request.revision !== item.revision
  ) {
    return res.status(409).json(conflict);
  }
  const now = new Date();
  if (action === "cancel") {
    if (
      !item.reservationId?.equals(requestId) ||
      !(await release(item.id, collegeId, requestId, "cancelled", now))
        .modifiedCount
    ) {
      return res.status(409).json(conflict);
    }
    await notices.cancelled(collegeId, item);
    return res.json({ state: "cancelled" });
  }
  if (request.state !== "open") return res.status(409).json(conflict);
  if (action === "withdraw" && !request.buyer.equals(id))
    return res.sendStatus(403);
  if (action === "decline" && !item.owner.equals(id))
    return res.sendStatus(403);
  if ((action === "counter" || action === "accept") && last.author.equals(id))
    return res.sendStatus(403);

  const filter = {
    ...scope,
    status: "available" as const,
    revision: matchRevision(item.revision),
    requests: {
      $elemMatch: {
        _id: request._id,
        state: "open" as const,
        offers: { $size: version },
      },
    },
  };
  if (action === "counter") {
    if (!item.price || !validAmount(amount) || amount === last.amount)
      return res.sendStatus(400);
    if (version >= maxOfferVersion)
      return res.status(409).json({ message: "Counteroffer limit reached." });
    const result = await Item.updateOne(filter, {
      $push: { "requests.$.offers": { author: id, amount, at: now } },
    });
    if (!result.modifiedCount) return res.status(409).json(conflict);
    await notices.counter(collegeId, last.author, item.title, amount);
    return res.json({ state: "open", version: version + 1, amount });
  }
  if (action === "accept") {
    const expiresAt = schedulingDeadline(now);
    const result = await Item.updateOne(filter, {
      $set: {
        status: "claimed",
        claimedBy: request.buyer,
        claimedByName: request.buyerName,
        agreedPrice: last.amount,
        reservationId: request._id,
        expiresAt,
        "requests.$.state": "accepted",
        "requests.$.acceptedAt": now,
      },
    });
    if (!result.modifiedCount) return res.status(409).json(conflict);
    await notices.reserved(
      collegeId,
      { owner: item.owner, claimedBy: request.buyer, title: item.title },
      last.amount,
      expiresAt,
    );
    return res.json({ state: "accepted", agreedPrice: last.amount, expiresAt });
  }
  const state = action === "withdraw" ? "withdrawn" : "declined";
  const result = await Item.updateOne(
    {
      ...filter,
      status: { $in: ["claimed", "available", "frozen"] },
    },
    { $set: { "requests.$.state": state, "requests.$.endedAt": now } },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);
  return res.json({ state });
};
