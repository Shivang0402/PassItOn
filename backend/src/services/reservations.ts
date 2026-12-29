import Item from "../models/Item.ts";

// Only the still-active reservation can release its listing.
export async function release(itemId: string, collegeId: string, reservationId: string, state: "expired" | "cancelled", now: Date) {
  return Item.updateOne({
    _id: itemId, collegeId, reservationId, status: "claimed", handover: null,
    ...(state === "expired"
      ? { appointment: null, expiresAt: { $lte: now } }
      : { $or: [{ appointment: null, expiresAt: { $gt: now } }, { "appointment.startsAt": { $gt: now } }] }),
    requests: { $elemMatch: { _id: reservationId, state: "accepted" } },
  }, {
    $set: { status: "available", claimedBy: null, claimedByName: "",
      "requests.$.state": state, "requests.$.endedAt": now },
    $unset: { appointment: 1, proposedSlots: 1, reservationId: 1, agreedPrice: 1, expiresAt: 1 },
  });
}

export async function expireReservations(now = new Date()) {
  const due = await Item.find({ status: "claimed", expiresAt: { $lte: now }, reservationId: { $ne: null } })
    .select("reservationId collegeId").sort("expiresAt").limit(100);
  let released = 0;
  for (const item of due) {
    released += (await release(item.id, String(item.collegeId), String(item.reservationId), "expired", now)).modifiedCount;
  }
  return released;
}
