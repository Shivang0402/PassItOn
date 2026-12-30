import mongoose from "mongoose";
import { StudentRecord } from "../models/StudentRecord.ts";
import User from "../models/User.ts";

// Existing verified accounts already proved their email and enrollment.
// Preserve their profile, role, historical verification and account ID.
export async function linkVerifiedStudent(id: string, apply: boolean) {
  return mongoose.connection.transaction(async session => {
    const user = await User.findOne({ _id: id, isEmailVerified: true,
      verificationStatus: "verified", verificationMethod: { $ne: "roster" },
      role: { $in: ["student", null] } }).session(session);
    if (!user?.collegeId || !user.enrollmentNumber) return false;
    const row = await StudentRecord.findOne({ collegeId: user.collegeId, email: user.email,
      enrollmentNumber: user.enrollmentNumber, userId: null }).session(session);
    if (!row || row.email !== user.email || row.enrollmentNumber !== user.enrollmentNumber) return false;
    if (apply) {
      row.userId = user._id;
      await row.save({ session });
      await User.updateOne({ _id: user._id }, { verificationMethod: "roster" }, { session });
    }
    return true;
  });
}
