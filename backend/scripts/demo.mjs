import "dotenv/config";
import mongoose from "mongoose";
import College from "../src/models/College.ts";
import User from "../src/models/User.ts";
import Desk from "../src/models/Desk.ts";
import Item from "../src/models/Item.ts";

const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/passiton";
if (process.env.NODE_ENV === "production" || !/^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(uri)) {
  throw new Error("Demo data requires local development MongoDB.");
}
await mongoose.connect(uri);
export const campus = "PassItOn Demo College";
export const email = key => key + "@passiton.example.invalid";

async function seed() {
  const keys = ["student", "seller", "admin", "moderator", "pending"];
  if (await College.exists({ name: campus }) || await User.exists({ email: { $in: keys.map(email) } })) {
    throw new Error("Demo records already exist. Leaving the database unchanged.");
  }
  const college = await College.create({ name: campus });
  const collegeId = college._id;
  const names = ["Asha Mehta", "Rohan Shah", "Neha Rao", "Kabir Jain", "Mira Das"];
  const [student, seller, admin] = await User.create(keys.map((key, i) => ({
    name: names[i], email: email(key), collegeId, enrollmentNumber: "DEMO-00" + (i + 1),
    course: "Computer Science", graduationYear: new Date().getFullYear() + 2,
    isEmailVerified: true, role: ["admin", "moderator"].includes(key) ? key : "student",
    verificationStatus: key === "pending" ? "unverified" : "verified",
    verificationMethod: key === "pending" ? null : "manual",
  })));
  const slots = Array.from({length: 6}, (_, i) => {
    const start = new Date(Date.now() + (1 + Math.floor(i / 2)) * 86400000);
    start.setUTCHours(i % 2 ? 9 : 5, 0, 0, 0);
    return { startsAt: start, endsAt: new Date(+start + 1800000), capacity: 4 };
  });
  await Desk.create({collegeId, name: "Library desk", location: "Ground floor, main entrance",
    weekdays: [0,1,2,3,4,5,6], opensAt: "09:00", closesAt: "17:00", slots});
  function listing(owner, title, price, image, description) {
    return {collegeId, owner: owner._id, ownerName: owner.name, title, price, description,
      imageUrl: "/assets/" + image, moderationStatus: "approved", reviewedBy: admin._id};
  }
  function offer(buyer, amount) {
    return {_id: new mongoose.Types.ObjectId(), buyer: buyer._id, buyerName: buyer.name,
      revision: 0, state: "open", offers: [{author: buyer._id, amount}]};
  }
  const accepted = {...offer(student, 0), state: "accepted", acceptedAt: new Date()};
  await Item.create([
    listing(seller, "Scientific calculator", 550, "calaculator.jpg", "Working calculator with protective cover."),
    listing(seller, "Workshop apron", 0, "Apron.jpg", "Clean cotton apron, size M. Free to collect."),
    {...listing(seller, "Mini drafter", 350, "drafter.jpg", "Adjustable arm and rulers for engineering drawing."), requests: [offer(student, 300)]},
    {...listing(student, "Drawing sheet case", 180, "sheet%20container.avif", "Adjustable tube with carrying strap."), requests: [offer(seller, 150)]},
    {...listing(student, "Lab apron", 120, "Apron.jpg", "Spare apron used for one semester."), moderationStatus: "pending", reviewedBy: undefined},
    {...listing(seller, "Unused drawing sheets", 0, "sheet.jpg", "Five spare sheets for first-year students."),
      requests: [accepted], status: "claimed", claimedBy: student._id, claimedByName: student.name,
      reservationId: accepted._id, agreedPrice: 0, expiresAt: new Date(Date.now() + 86400000)}
  ]);
  console.log("Created", campus);
}
if (process.argv[2] === "seed") {
  try { await seed(); } finally { await mongoose.disconnect(); }
}
