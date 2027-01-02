import { reviewHistory } from "./ReviewEvent.ts";
import mongoose from "mongoose";

export const roles = ["student", "moderator", "admin"] as const;
export type Role = (typeof roles)[number];

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      sparse: true,
      lowercase: true,
      index: true,
    },
    reviewHistory,
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: "College", required: true },
    enrollmentNumber: { type: String, required: true },
    course: { type: String, default: "" },
    graduationYear: { type: Number, required: true },
    isEmailVerified: { type: Boolean, default: false },
    role: { type: String, enum: roles, required: true, default: "student" },
    verificationStatus: {
      type: String,
      enum: ["unverified", "review", "verified", "rejected"],
      default: "unverified",
    },
    verificationReason: { type: String, default: "" },
    verificationRevision: { type: Number, default: 0 },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    verificationMethod: { type: String, enum: ["manual", "erp", "roster"], default: null },
  },
  { timestamps: true },
);

UserSchema.index({ collegeId: 1, enrollmentNumber: 1 });
UserSchema.index(
  { collegeId: 1, enrollmentNumber: 1 },
  {
    unique: true,
    name: "verified_enrollment",
    partialFilterExpression: { verificationStatus: "verified" },
  },
);
export default mongoose.model("User", UserSchema);
