import { Types } from "mongoose";
import Notification from "../models/Notification.ts";
import Desk from "../models/Desk.ts";
import College from "../models/College.ts";
import Item from "../models/Item.ts";
import User from "../models/User.ts";
import { StudentRecord, RosterEvent } from "../models/StudentRecord.ts";

export const demoCollege = "67de00000000000000000000";
const demoStudents = [
  {
    key: "maya",
    name: "Maya",
    id: "67de00000000000000000001",
    item: "67de00000000000000000011",
    title: "Engineering textbooks",
    image: "engineering-books.jpg",
    price: 350,
  },
  {
    key: "arjun",
    name: "Arjun",
    id: "67de00000000000000000002",
    item: "67de00000000000000000012",
    title: "Scientific calculator",
    image: "calaculator.jpg",
    price: 500,
  },
];

export const demoAccounts = [
  ...demoStudents.map((student) => ({ ...student, role: "student" as const })),
  { key: "moderator", name: "Riya", role: "moderator", id: "67de00000000000000000003" },
  { key: "admin", name: "Kabir", role: "admin", id: "67de00000000000000000004" },
] as const;

export async function seedDemo() {
  const options = { upsert: true, timestamps: false };
  const now = new Date();
  const dates = { createdAt: now, updatedAt: now };
  await College.updateOne(
    { _id: demoCollege, name: "PassItOn Demo Campus" },
    { $setOnInsert: { active: true } },
    options,
  );
  const slots = Array.from({ length: 14 }, (_, i) => {
    const startsAt = new Date(now);
    startsAt.setUTCDate(now.getUTCDate() + i + 1);
    startsAt.setUTCHours(6, 0, 0, 0);
    return { startsAt, endsAt: new Date(+startsAt + 1800000), capacity: 4 };
  });
  const desk = { collegeId: demoCollege, name: "Library desk" };
  await Desk.updateOne(
    desk,
    {
      $setOnInsert: {
        location: "Ground floor",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        opensAt: "09:00",
        closesAt: "17:00",
        slots,
      },
    },
    options,
  );
  await Desk.updateOne({ ...desk, "slots.startsAt": { $not: { $gt: now } } }, { slots });
  for (const student of demoAccounts) {
    const identity = {
      collegeId: demoCollege,
      email: student.key + "@demo.invalid",
      enrollmentNumber: "DEMO-" + student.key.toUpperCase(),
    };
    const profile = { ...dates, name: student.name, graduationYear: 2099 };
    await User.updateOne(
      { _id: student.id, ...identity, role: student.role },
      {
        $setOnInsert: {
          ...profile,
          isEmailVerified: true,
          verificationStatus: "verified",
          verificationMethod: "roster",
        },
      },
      options,
    );
    await StudentRecord.updateOne(
      { ...identity, userId: student.id },
      { $setOnInsert: profile },
      options,
    );
    await Notification.updateOne(
      { _id: student.id, collegeId: demoCollege, recipient: student.id },
      {
        $setOnInsert:
          student.role !== "student"
            ? {
                heading: "Exchange reported",
                text: "Review the calculator issue.",
                page: "Staff issues",
              }
            : { heading: "New offer", text: "Check the offer on your listing.", page: "Requests" },
      },
      options,
    );
    if (!("item" in student)) continue;
    await Item.updateOne(
      { _id: student.item, collegeId: demoCollege, owner: student.id },
      {
        $setOnInsert: {
          ...dates,
          title: student.title,
          ownerName: student.name,
          description: "Used for one semester. Available for pickup on campus.",
          condition: "Good",
          price: student.price,
          imageUrl: "/assets/" + student.image,
          moderationStatus: "approved",
        },
      },
      options,
    );
  }
  const [maya, arjun] = demoStudents;
  const moderator = demoAccounts.find((a) => a.role === "moderator")!;
  const admin = demoAccounts.find((a) => a.role === "admin")!;
  await RosterEvent.updateOne(
    { _id: admin.id, collegeId: demoCollege },
    {
      $setOnInsert: {
        ...dates,
        actor: admin.id,
        action: "Import",
        results: ["Added demo accounts"],
      },
    },
    options,
  );

  const library = await Desk.findOne(desk).orFail();
  const upcoming = library.slots.find(
    (row) => row.startsAt > now && +row.startsAt <= +now + 86400000,
  );
  if (!upcoming && !(await Item.exists({ _id: "67de00000000000000000028" }))) {
    library.slots.push({
      startsAt: new Date(+now + 3600000),
      endsAt: new Date(+now + 5400000),
      capacity: 4,
    });
    await library.save();
  }
  const slot = upcoming ?? library.slots.at(-1)!;
  const samples = [
    [21, maya, "Workshop apron", "Apron.jpg", 0, "pending"],
    [22, arjun, "Drawing sheets", "sheet.jpg", 80, "pending"],
    [23, maya, "Mini drafter", "drafter.jpg", 300, "open"],
    [24, arjun, "Drawing tube", "sheet%20container.avif", 150, "open"],
    [25, maya, "Spare lab apron", "Apron.jpg", 0, "free"],
    [26, arjun, "Practice sheets", "sheet.jpg", 0, "free"],
    [27, maya, "First-year books", "engineering-books.jpg", 250, "accepted"],
    [28, arjun, "Engineering drafter", "drafter.jpg", 220, "booked"],
    [29, maya, "Calculator with case", "calaculator.jpg", 450, "frozen"],
    [30, arjun, "Lab coat", "Apron.jpg", 0, "completed"],
    [31, maya, "Drawing set", "drafter.jpg", 200, "rejected"],
    [32, arjun, "Maths textbooks", "engineering-books.jpg", 200, "rejected"],
    [33, maya, "Sketch sheets", "sheet.jpg", 0, "completed"],
    [34, arjun, "Portfolio tube", "sheet%20container.avif", 120, "accepted"],
  ] as const;
  for (const [number, owner, title, image, price, kind] of samples) {
    const buyer = owner === maya ? arjun : maya;
    const _id = "67de000000000000000000" + number;
    const moderationStatus = kind === "pending" || kind === "rejected" ? kind : "approved";
    const completed = kind === "completed";
    const exchange = completed || kind === "booked" || kind === "accepted" || kind === "frozen";
    const reservationId = new Types.ObjectId();
    const data = {
      ...dates,
      title,
      ownerName: owner.name,
      price,
      condition: "Good",
      moderationStatus,
      imageUrl: "/assets/" + image,
      description: title + ". Used for one term and ready for campus pickup.",
      ...(kind === "rejected" && {
        rejectionReason: "Please add a clearer photo and describe the condition.",
      }),
      ...(kind !== "pending" && {
        reviewedBy: moderator.id,
        reviewHistory: [{ actor: moderator.id, action: moderationStatus, revision: 0, at: now }],
      }),
      ...((exchange || kind === "open") && {
        requests: [
          {
            _id: reservationId,
            buyer: buyer.id,
            buyerName: buyer.name,
            revision: 0,
            offers: [{ author: buyer.id, amount: kind === "open" ? price - 20 : price, at: now }],
            state: completed ? "completed" : exchange ? "accepted" : "open",
            ...(exchange && { acceptedAt: now }),
            ...(completed && { endedAt: now }),
          },
        ],
      }),
      ...(exchange && {
        reservationId,
        agreedPrice: price,
        claimedBy: buyer.id,
        claimedByName: buyer.name,
        status: completed ? "received" : kind === "frozen" ? "frozen" : "claimed",
      }),
      ...(kind === "accepted" && { expiresAt: new Date(+now + 86400000) }),
      ...(kind === "booked" && {
        appointment: {
          _id: new Types.ObjectId(),
          deskId: library._id,
          slotId: slot._id,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          seat: 0,
        },
      }),
      ...(kind === "frozen" && {
        issues: [
          {
            exchangeId: reservationId,
            buyer: buyer.id,
            reporter: buyer.id,
            description: "The calculator case is missing. Can we confirm before pickup?",
            openedAt: now,
          },
        ],
      }),
    };
    await Item.updateOne(
      { _id, collegeId: demoCollege, owner: owner.id },
      { $setOnInsert: data },
      options,
    );
  }
}
