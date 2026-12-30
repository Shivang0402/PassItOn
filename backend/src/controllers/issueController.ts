import { Types } from "mongoose";
import Item from "../models/Item.ts";
import * as notices from "../services/notifications.ts";
import {
  reservationFields,
  schedulingDeadline,
  unclaimed,
} from "../services/reservations.ts";
import type { Handler } from "../types/http.ts";
import { isObjectId, isText } from "../validation.ts";

const conflict = { message: "Exchange changed. Refresh before trying again." };

export const report: Handler = async (req, res) => {
  const { id, collegeId } = res.locals.user;
  const description = req.body?.description;
  if (!isText(description) || description.length > 1000) {
    return res
      .status(400)
      .json({ message: "Describe the problem in 1 to 1000 characters." });
  }
  const scope = {
    collegeId,
    reservationId: req.params.id,
    $or: [{ owner: id }, { claimedBy: id }],
  };
  const item = await Item.findOne(scope).select("claimedBy owner title");
  if (!item?.claimedBy) return res.sendStatus(404);

  const openedAt = new Date();
  const issueId = new Types.ObjectId();
  // All reservation and handover writes require claimed status. Freeze in the report write.
  const result = await Item.updateOne(
    {
      ...scope,
      status: "claimed",
      $nor: [{ expiresAt: { $lte: openedAt } }],
    },
    {
      $set: { status: "frozen" },
      $unset: { "handover.buyerPass": 1, "handover.sellerPass": 1 },
      $push: {
        issues: {
          _id: issueId,
          exchangeId: req.params.id,
          buyer: item.claimedBy,
          reporter: id,
          description: description.trim(),
          openedAt,
        },
      },
    },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);
  await notices.reported(collegeId, item, issueId);
  return res.status(201).json({ issueId, openedAt, frozen: true });
};

export const history: Handler = async (req, res) => {
  const { id, collegeId } = res.locals.user;
  const item = await Item.findOne({
    collegeId,
    $or: [
      { reservationId: req.params.id },
      { "issues.exchangeId": req.params.id },
    ],
  }).select("owner claimedBy reservationId +issues");
  if (!item) return res.sendStatus(404);
  const reports = (item.issues ?? []).filter((i) =>
    i.exchangeId.equals(req.params.id),
  );
  // A listing may have a different buyer after a cancellation.
  const buyer = reports[0]?.buyer ?? item.claimedBy;
  if (!item.owner.equals(id) && !buyer?.equals(id)) return res.sendStatus(404);
  return res.json(
    reports.map((i) => ({
      issueId: i._id,
      openedAt: i.openedAt,
      description: i.reporter.equals(id) ? i.description : undefined,
      outcome: i.outcome,
      resolution: i.resolution,
      resolvedAt: i.resolvedAt,
    })),
  );
};

function independentStaff(collegeId: string, id: string) {
  return {
    collegeId,
    status: "frozen" as const,
    owner: { $ne: id },
    claimedBy: { $ne: id },
  };
}

export const queue: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const { after } = req.query;
  if (after !== undefined && !isObjectId(after)) return res.sendStatus(400);
  const items = await Item.find({
    ...independentStaff(collegeId, id),
    ...(after ? { _id: { $gt: after } } : {}),
  })
    .select("title reservationId appointment +issues +handover")
    .sort("_id")
    .limit(50);
  return res.json(
    items.map((item) => ({
      itemId: item._id,
      title: item.title,
      appointmentId: item.appointment?._id,
      issue: item.issues?.at(-1),
      canCancel: !item.handover?.inspectedAt,
    })),
  );
};

export const resolve: Handler = async (req, res) => {
  const { id, collegeId } = res.locals.user;
  const { outcome, resolution } = req.body ?? {};
  if (
    !isObjectId(req.params.id) ||
    (outcome !== "resume" && outcome !== "cancel") ||
    !isText(resolution) ||
    resolution.length > 500
  ) {
    return res.status(400).json({
      message:
        "Choose resume or cancel and give a reason of up to 500 characters.",
    });
  }
  const scope = {
    ...independentStaff(collegeId, id),
    issues: { $elemMatch: { _id: req.params.id, resolvedAt: null } },
  };
  const item = await Item.findOne(scope).select("+issues +handover");
  const issue = item?.issues?.id(req.params.id);
  if (!item || !issue) return res.sendStatus(404);
  const now = new Date();
  const decision = {
    "issues.$[report].resolvedAt": now,
    "issues.$[report].resolvedBy": id,
    "issues.$[report].outcome": outcome,
    "issues.$[report].resolution": resolution.trim(),
  };
  const report = { "report._id": issue._id };
  const filter = { ...scope, reservationId: issue.exchangeId };
  if (outcome === "cancel") {
    // After inspection, money or property may have changed hands. Never release automatically.
    const result = await Item.updateOne(
      {
        ...filter,
        "handover.inspectedAt": null,
        "handover.paidAt": null,
        "handover.receivedAt": null,
      },
      {
        $set: {
          ...decision,
          ...unclaimed,
          moderationStatus: "rejected",
          rejectionReason:
            "Exchange cancelled after review. Edit and resubmit before publishing.",
          "requests.$[winner].state": "cancelled",
          "requests.$[winner].endedAt": now,
        },
        $inc: { revision: 1 },
        $unset: reservationFields,
      },
      { arrayFilters: [report, { "winner._id": issue.exchangeId }] },
    );
    if (!result.modifiedCount)
      return res.status(409).json({
        message: "Cannot cancel after inspection or a newer decision.",
      });
  } else {
    const paused = now.getTime() - issue.openedAt.getTime();
    // A slot missed during review should not count as a no-show.
    const rebook =
      item.appointment &&
      item.appointment.endsAt > issue.openedAt &&
      item.appointment.endsAt <= now &&
      !(item.handover?.buyerAt && item.handover?.sellerAt);
    const deadline = rebook
      ? schedulingDeadline(now)
      : item.expiresAt && new Date(item.expiresAt.getTime() + paused);
    const result = await Item.updateOne(
      filter,
      {
        $set: {
          ...decision,
          status: "claimed",
          ...(deadline && { expiresAt: deadline }),
        },
        ...(rebook && {
          $unset: { appointment: 1, handover: 1, proposedSlots: 1 },
        }),
      },
      { arrayFilters: [report] },
    );
    if (!result.modifiedCount) return res.status(409).json(conflict);
  }
  await notices.resolved(collegeId, item, outcome);
  return res.json({ outcome, resolvedAt: now });
};
