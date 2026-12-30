import { Types } from "mongoose";
import Desk from "../models/Desk.ts";
import Item from "../models/Item.ts";
import * as notices from "../services/notifications.ts";
import type { Handler } from "../types/http.ts";
import { isObjectId } from "../validation.ts";

const conflict = { message: "Availability changed. Refresh your appointment." };

function exchange(collegeId: string, reservationId: string) {
  return { collegeId, reservationId, status: "claimed" as const };
}

export const read: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const item = await Item.findOne({
    collegeId,
    reservationId: req.params.id,
    status: { $in: ["claimed", "frozen"] },
    $or: [{ owner: id }, { claimedBy: id }],
  }).select("+proposedSlots");
  if (!item) return res.sendStatus(404);
  return res.json({
    appointment: item.appointment ?? null,
    slotIds: item.proposedSlots ?? [],
    frozen: item.status === "frozen",
    scheduleBy: item.status === "frozen" ? null : (item.expiresAt ?? null),
  });
};

export const propose: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const ids = req.body?.slotIds;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 20 ||
    !ids.every(isObjectId)
  )
    return res.sendStatus(400);
  const slots = new Set(ids.map((id) => id.toLowerCase()));
  if (slots.size !== ids.length) return res.sendStatus(400);
  const desks = await Desk.find({ collegeId, "slots._id": { $in: ids } });
  for (const desk of desks) {
    for (const slot of desk.slots) {
      if (slot.startsAt.getTime() > Date.now()) slots.delete(String(slot._id));
    }
  }
  if (slots.size)
    return res
      .status(400)
      .json({ message: "Choose future slots at your college." });
  const now = new Date();
  const result = await Item.updateOne(
    {
      ...exchange(collegeId, req.params.id),
      owner: id,
      $or: [
        { expiresAt: { $gt: now } },
        { "appointment.startsAt": { $gt: now } },
      ],
    },
    { $set: { proposedSlots: ids } },
  );
  if (!result.matchedCount) return res.sendStatus(404);
  return res.json({ slotIds: ids });
};

export const book: Handler = async (req, res) => {
  const { collegeId, id } = res.locals.user;
  const { slotId, previousId = null } = req.body ?? {};
  if (!isObjectId(slotId) || (previousId !== null && !isObjectId(previousId)))
    return res.sendStatus(400);
  const scope = { ...exchange(collegeId, req.params.id), claimedBy: id };
  const item = await Item.findOne(scope).select("+proposedSlots");
  if (!item) return res.sendStatus(404);
  if (item.appointment?.slotId.equals(slotId))
    return res.json(item.appointment);
  if (
    item.appointment
      ? !item.appointment._id.equals(previousId)
      : previousId !== null
  ) {
    return res.status(409).json(conflict);
  }
  if (!item.proposedSlots?.some((s) => s.equals(slotId)))
    return res.status(409).json(conflict);
  const desk = await Desk.findOne({ collegeId, "slots._id": slotId });
  const slot = desk?.slots.id(slotId);
  if (!desk || !slot) return res.sendStatus(404);

  // Wait for the unique seat index before allowing any concurrent bookings.
  await Item.init();
  const occupied = await Item.distinct("appointment.seat", {
    "appointment.slotId": slotId,
  });
  for (let seat = 1; seat <= slot.capacity; seat++) {
    if (occupied.includes(seat)) continue;
    const now = new Date();
    if (slot.startsAt <= now) break;
    const appointment = {
      _id: new Types.ObjectId(),
      deskId: desk._id,
      slotId: slot._id,
      seat,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
    };
    try {
      const result = await Item.updateOne(
        {
          ...scope,
          handover: null,
          proposedSlots: { $in: [slot._id] },
          ...(previousId === null
            ? { appointment: null, expiresAt: { $gt: now } }
            : {
                "appointment._id": previousId,
                "appointment.startsAt": { $gt: now },
              }),
        },
        { $set: { appointment }, $unset: { expiresAt: 1 } },
      );
      if (result.modifiedCount) {
        await notices.booked(collegeId, item, desk, slot, previousId !== null);
        return res.status(201).json(appointment);
      }
      break;
    } catch (error) {
      // Another exchange won this seat. The failed write preserves the original booking.
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  const retry = await Item.findOne({
    ...scope,
    "appointment.slotId": slotId,
  }).select("appointment");
  if (retry) return res.json(retry.appointment);
  return res.status(409).json(conflict);
};
