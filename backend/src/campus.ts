import "dotenv/config";
import mongoose from "mongoose";
import connectDatabase from "./config/database.ts";
import College from "./models/College.ts";
import User from "./models/User.ts";

const [action, ...args] = process.argv.slice(2);
await connectDatabase();
try {
  if (action === "add" && args.length) {
    for (const raw of args) {
      const name = raw.trim().replace(/\s+/g, " ");
      if (!name) throw new Error("Provide a college name");
      await College.updateOne({ name }, { $setOnInsert: { active: true } }, { upsert: true });
      console.log(name);
    }
  } else if (action === "review") {
    console.table(await User.find({ verificationStatus: "review" })
      .select("email collegeId enrollmentNumber").lean());
  } else if (action === "resolve" && args.length === 2 && ["verified", "rejected"].includes(args[1])) {
    const result = await User.updateOne({ _id: args[0], verificationStatus: "review" },
      { verificationStatus: args[1], verificationMethod: "manual" });
    if (!result.modifiedCount) throw new Error("No matching pending review");
  } else {
    throw new Error('Use add "Campus name", review, or resolve USER_ID verified|rejected');
  }
} finally {
  await mongoose.disconnect();
}
