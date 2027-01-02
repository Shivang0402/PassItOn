import { linkVerifiedStudent } from "./services/migrateStudent.ts";
import { StudentRecord } from "./models/StudentRecord.ts";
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
  } else if (action === "link" && (!args.length || (args.length === 1 && args[0] === "--apply"))) {
    await Promise.all([User.init(), StudentRecord.init()]);
    const apply = args[0] === "--apply";
    const candidates = User.find({
      isEmailVerified: true,
      verificationStatus: "verified",
      verificationMethod: { $ne: "roster" },
      role: { $in: ["student", null] },
    })
      .select("_id")
      .cursor();
    for await (const user of candidates) {
      const matched = await linkVerifiedStudent(user.id, apply);
      console.log(user.id, matched ? (apply ? "linked" : "match") : "check manually");
    }
  } else {
    throw new Error('Use add "Campus name" or link [--apply]');
  }
} finally {
  await mongoose.disconnect();
}
