import { createHash, randomBytes } from "node:crypto";
import Item, { type ItemRecord } from "../models/Item.ts";
import * as notices from "../services/notifications.ts";
import { reservationFields, unclaimed } from "../services/reservations.ts";
import type { Handler } from "../types/http.ts";
import { isText } from "../validation.ts";

function active(collegeId: string, appointmentId: string) {
  return {
    collegeId,
    "appointment._id": appointmentId,
    status: "claimed" as const,
    reservationId: { $ne: null },
  };
}

function independent(id: string) {
  return { owner: { $ne: id }, claimedBy: { $ne: id } };
}

const present = {
  "handover.buyerAt": { $ne: null },
  "handover.sellerAt": { $ne: null },
};
const settled = {
  "handover.inspectedAt": { $ne: null },
  $or: [
    { agreedPrice: 0 },
    { agreedPrice: { $gt: 0 }, "handover.paidAt": { $ne: null } },
  ],
};
const digest = (code: string) =>
  createHash("sha256").update(code).digest("hex");
const conflict = {
  message:
    "Action unavailable. Refresh the appointment and check its current step.",
};

// Include unresolved past appointments so staff can record no-shows.
export const deskAppointments: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const items = await Item.find({
    collegeId,
    ...independent(id),
    status: { $in: ["claimed", "frozen"] },
    "appointment.deskId": req.params.id,
    "appointment.startsAt": { $lte: new Date(Date.now() + 24 * 60 * 60_000) },
  })
    .select("title ownerName claimedByName status appointment +handover")
    .sort("appointment.startsAt");
  return res.json(
    items.map((item) => ({
      appointment: item.appointment,
      frozen: item.status === "frozen",
      title: item.title,
      seller: item.ownerName,
      buyer: item.claimedByName,
      buyerAt: item.handover?.buyerAt,
      sellerAt: item.handover?.sellerAt,
    })),
  );
};

function nextStep(
  item: Pick<ItemRecord, "status" | "handover" | "agreedPrice">,
) {
  const h = item.handover;
  if (item.status === "frozen") return "frozen";
  if (h?.closedAt) return "completed";
  if (!h?.buyerAt || !h.sellerAt) return "check-in";
  if (!h.inspectedAt) return "inspection";
  if (item.agreedPrice && !h.paidAt) return "payment";
  if (!h.receivedAt) return "possession";
  return "close";
}

export const summary: Handler = async (req, res) => {
  const { collegeId, id, role } = res.locals.user;
  const item = await Item.findOne({
    collegeId,
    "appointment._id": req.params.id,
  }).select("+handover");
  if (!item?.appointment) return res.sendStatus(404);
  const participant = item.owner.equals(id) || item.claimedBy?.equals(id);
  if (!participant && (role === "student" || item.status === "received"))
    return res.sendStatus(404);
  const h = item.handover;
  const next = nextStep(item);
  // Never return pass digests, staff notes or other requests.
  return res.json({
    reference: item.appointment._id,
    exchangeId: item.reservationId,
    itemId: item._id,
    title: item.title,
    buyer: item.claimedByName,
    seller: item.ownerName,
    deskId: item.appointment.deskId,
    startsAt: item.appointment.startsAt,
    endsAt: item.appointment.endsAt,
    agreedPrice: item.agreedPrice,
    next,
    buyerAt: h?.buyerAt,
    sellerAt: h?.sellerAt,
    inspectedAt: h?.inspectedAt,
    paymentAcknowledgedAt: h?.paidAt,
    possessionConfirmedAt: h?.receivedAt,
    completedAt: h?.closedAt,
  });
};

export const issuePass: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const scope = active(collegeId, req.params.id);
  const item = await Item.findOne({
    ...scope,
    $or: [{ owner: id }, { claimedBy: id }],
  });
  if (!item?.appointment) return res.sendStatus(404);
  const side = item.owner.equals(id) ? "seller" : "buyer";
  const now = new Date();
  const expiresAt = new Date(
    Math.min(now.getTime() + 5 * 60_000, item.appointment.endsAt.getTime()),
  );
  const code = randomBytes(16).toString("hex");
  const result = await Item.updateOne(
    {
      ...scope,
      "appointment.startsAt": { $lte: now },
      "appointment.endsAt": { $gt: now },
      [`handover.${side}At`]: null,
    },
    { $set: { [`handover.${side}Pass`]: { digest: digest(code), expiresAt } } },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);
  return res.json({ side, code, expiresAt });
};

export const checkIn: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const { side, code, manualReason } = req.body ?? {};
  if (side !== "buyer" && side !== "seller") return res.sendStatus(400);
  const manual = manualReason !== undefined;
  if (manual) {
    if (
      code !== undefined ||
      !isText(manualReason) ||
      manualReason.length > 300
    )
      return res.sendStatus(400);
  } else if (typeof code !== "string" || !/^[a-f0-9]{32}$/.test(code)) {
    return res.sendStatus(400);
  }
  const pass = `handover.${side}Pass`;
  const attendance = `handover.${side}At`;
  const now = new Date();
  const result = await Item.updateOne(
    {
      ...active(collegeId, req.params.id),
      ...independent(id),
      "appointment.startsAt": { $lte: now },
      "appointment.endsAt": { $gt: now },
      [attendance]: null,
      ...(manual
        ? {}
        : {
            [pass + ".digest"]: digest(String(code)),
            [pass + ".expiresAt"]: { $gt: now },
          }),
    },
    {
      $set: { [attendance]: now },
      $unset: { [pass]: 1 },
      $push: {
        reviewHistory: {
          actor: id,
          appointmentId: req.params.id,
          action: side + (manual ? ":manual-check-in" : ":check-in"),
          reason: manualReason,
        },
      },
    },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);
  return res.json({ side, checkedInAt: now });
};

// Only an inspection refusal or incomplete attendance can release an in-progress booking.
export const inspect: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const { accepted, reason } = req.body ?? {};
  if (
    typeof accepted !== "boolean" ||
    (!accepted && (!isText(reason) || reason.length > 300))
  ) {
    return res.sendStatus(400);
  }
  const now = new Date();
  const filter = {
    ...active(collegeId, req.params.id),
    ...present,
    claimedBy: id,
    "handover.inspectedAt": null,
    "requests.state": "accepted" as const,
  };
  const result = await Item.updateOne(
    filter,
    accepted
      ? {
          $set: { "handover.inspectedAt": now },
        }
      : {
          $set: {
            ...unclaimed,
            moderationStatus: "rejected",
            rejectionReason:
              "Inspection declined. Correct the listing and resubmit.",
            "requests.$.state": "rejected",
            "requests.$.endedAt": now,
          },
          $inc: { revision: 1 },
          $unset: reservationFields,
          $push: {
            reviewHistory: {
              actor: id,
              appointmentId: req.params.id,
              action: "inspection-declined",
              reason,
            },
          },
        },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);
  return res.json({ accepted });
};

export const payment: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const result = await Item.updateOne(
    {
      ...active(collegeId, req.params.id),
      owner: id,
      agreedPrice: { $gt: 0 },
      "handover.inspectedAt": { $ne: null },
      "handover.paidAt": null,
    },
    { $set: { "handover.paidAt": new Date() } },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);
  return res.json({ next: "possession" });
};

export const possession: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const result = await Item.updateOne(
    {
      ...active(collegeId, req.params.id),
      ...settled,
      claimedBy: id,
      "handover.receivedAt": null,
    },
    { $set: { "handover.receivedAt": new Date() } },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);
  return res.json({ next: "close" });
};

export const close: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const now = new Date();
  const item = await Item.findOneAndUpdate(
    {
      ...active(collegeId, req.params.id),
      ...independent(id),
      ...present,
      ...settled,
      "handover.receivedAt": { $ne: null },
      "requests.state": "accepted",
    },
    {
      $set: {
        status: "received",
        "handover.closedAt": now,
        "handover.closedBy": id,
        "requests.$.state": "completed",
        "requests.$.endedAt": now,
      },
      $push: {
        reviewHistory: {
          actor: id,
          appointmentId: req.params.id,
          action: "completed",
        },
      },
    },
  ).select("owner claimedBy title");
  if (!item) return res.status(409).json(conflict);
  await notices.completed(collegeId, item, req.params.id);
  return res.json({ reference: req.params.id, completedAt: now });
};

export const noShow: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const now = new Date();
  const result = await Item.updateOne(
    {
      ...active(collegeId, req.params.id),
      ...independent(id),
      "appointment.endsAt": { $lte: now },
      $or: [{ "handover.buyerAt": null }, { "handover.sellerAt": null }],
      "requests.state": "accepted",
      "handover.inspectedAt": null,
    },
    {
      $set: {
        ...unclaimed,
        "requests.$.state": "no-show",
        "requests.$.endedAt": now,
      },
      $unset: reservationFields,
      $push: {
        reviewHistory: {
          actor: id,
          appointmentId: req.params.id,
          action: "no-show",
        },
      },
    },
  );
  if (!result.modifiedCount) return res.status(409).json(conflict);
  return res.json({ state: "no-show" });
};
