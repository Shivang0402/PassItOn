import Desk from "../models/Desk.ts";
import Item from "../models/Item.ts";
import type { Handler } from "../types/http.ts";
import { isText } from "../validation.ts";

const clock = (v: unknown): v is string =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const instant = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:00(?:\.000)?Z$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString() === v.replace(/:00Z$/, ":00.000Z");

export const create: Handler = async (req, res) => {
  const {
    name,
    location,
    weekdays,
    opensAt,
    closesAt,
    timeZone = "Asia/Kolkata",
  } = req.body ?? {};
  if (
    !isText(name) ||
    name.length > 80 ||
    !isText(location) ||
    location.length > 200 ||
    !clock(opensAt) ||
    !clock(closesAt) ||
    opensAt >= closesAt ||
    !isText(timeZone) ||
    !Array.isArray(weekdays) ||
    !weekdays.length ||
    weekdays.length > 7 ||
    !weekdays.every((d) => Number.isInteger(d) && d >= 1 && d <= 7) ||
    new Set(weekdays).size !== weekdays.length
  )
    return res.sendStatus(400);
  try {
    new Intl.DateTimeFormat("en", { timeZone });
  } catch {
    return res.sendStatus(400);
  }
  try {
    const desk = await Desk.create({
      collegeId: res.locals.user.collegeId,
      name,
      location,
      weekdays,
      opensAt,
      closesAt,
      timeZone,
    });
    return res.status(201).json(desk);
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    return res.status(409).json({ message: "Desk name already in use." });
  }
};

export const list: Handler = async (_req, res) => {
  return res.json(
    await Desk.find({ collegeId: res.locals.user.collegeId })
      .select("-slots")
      .sort("name"),
  );
};

function local(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    day:
      ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday) + 1,
    date: [p.year, p.month, p.day].join("-"),
    time: p.hour + ":" + p.minute,
  };
}

export const publish: Handler = async (req, res) => {
  const { startsAt, endsAt, capacity } = req.body ?? {};
  if (
    !instant(startsAt) ||
    !instant(endsAt) ||
    typeof capacity !== "number" ||
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 100
  )
    return res.sendStatus(400);
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const filter = { _id: req.params.id, collegeId: res.locals.user.collegeId };
  const desk = await Desk.findOne(filter).select("-slots");
  if (!desk) return res.sendStatus(404);
  const from = local(start, desk.timeZone);
  const to = local(end, desk.timeZone);
  if (
    start.getTime() <= Date.now() ||
    start >= end ||
    from.date !== to.date ||
    from.time >= to.time ||
    !desk.weekdays.includes(from.day) ||
    from.time < desk.opensAt ||
    to.time > desk.closesAt
  ) {
    return res
      .status(400)
      .json({ message: "Choose a future slot within desk hours." });
  }
  const updated = await Desk.findOneAndUpdate(
    {
      ...filter,
      slots: {
        $not: {
          $elemMatch: { startsAt: { $lt: end }, endsAt: { $gt: start } },
        },
      },
    },
    { $push: { slots: { startsAt: start, endsAt: end, capacity } } },
    { returnDocument: "after" },
  );
  if (!updated)
    return res.status(409).json({ message: "Desk slots cannot overlap." });
  return res.status(201).json(updated.slots.at(-1));
};

export const slots: Handler = async (req, res) => {
  const { collegeId } = res.locals.user;
  const desk = await Desk.findOne({ _id: req.params.id, collegeId });
  if (!desk) return res.sendStatus(404);
  const future = desk.slots
    .filter((s) => s.startsAt.getTime() > Date.now())
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const booked = await Item.find({
    collegeId,
    "appointment.slotId": { $in: future.map((s) => s._id) },
  }).select("appointment.slotId");
  const counts = new Map<string, number>();
  for (const item of booked) {
    const key = String(item.appointment?.slotId);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return res.json(
    future.map((s) => ({
      ...s.toObject(),
      remaining: s.capacity - (counts.get(String(s._id)) ?? 0),
    })),
  );
};
