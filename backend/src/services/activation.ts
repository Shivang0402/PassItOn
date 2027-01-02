import mongoose from "mongoose";
import College from "../models/College.ts";
import Item from "../models/Item.ts";
import User from "../models/User.ts";
import { StudentRecord } from "../models/StudentRecord.ts";
import { eligible } from "./membership.ts";

export async function activate(email: string, enrollmentNumber: string) {
  return mongoose.connection.transaction(async (db) => {
    const rows = await StudentRecord.find({ email, enrollmentNumber }).limit(2).session(db);
    const row = rows[0];
    if (
      rows.length !== 1 ||
      row.userId ||
      !eligible(row) ||
      !(await College.exists({ _id: row.collegeId, active: true }).session(db))
    )
      return;
    const user = await User.findOne({ email }).session(db);
    if (
      user &&
      (user.role !== "student" ||
        user.verificationMethod === "roster" ||
        (user.collegeId && !row.collegeId.equals(user.collegeId)) ||
        (user.enrollmentNumber && user.enrollmentNumber !== enrollmentNumber))
    )
      return;

    const account = await User.findOneAndUpdate(
      { email },
      {
        $set: {
          collegeId: row.collegeId,
          enrollmentNumber,
          name: row.name,
          course: row.department,
          graduationYear: row.graduationYear,
          isEmailVerified: true,
          role: "student",
          verificationStatus: "verified",
          verificationMethod: "roster",
          verificationReason: "",
        },
        $unset: { password: 1, verifiedBy: 1 },
      },
      { upsert: true, returnDocument: "after", strict: false, session: db },
    );
    row.userId = account._id;
    await row.save({ session: db });
    if (user && !user.collegeId)
      await Item.updateMany(
        { owner: account._id, collegeId: null },
        { collegeId: row.collegeId },
        { session: db },
      );
    return account.id as string;
  });
}
