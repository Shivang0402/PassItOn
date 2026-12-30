import type { HydratedDocument, InferSchemaType } from "mongoose";
import type User from "../models/User.ts";
import College from "../models/College.ts";
import { StudentRecord } from "../models/StudentRecord.ts";

export function enrollment(value: unknown) {
  if (typeof value === "string" && /^[a-z0-9][a-z0-9./_-]{0,49}$/i.test(value.trim()))
    return value.trim().toUpperCase();
}

export function eligible(record: { status: string; graduationYear: number }) {
  const grace = Number(process.env.GRADUATION_GRACE_YEARS ?? 0);
  return record.status === "active" && Number.isSafeInteger(grace) && grace >= 0 &&
    record.graduationYear + grace >= new Date().getUTCFullYear();
}

export async function canAccess(user: HydratedDocument<InferSchemaType<typeof User.schema>>) {
  if (!user.collegeId || !user.isEmailVerified || user.verificationStatus !== "verified") return false;
  // Independently provisioned staff have no student membership.
  if ((user.role === "admin" || user.role === "moderator") && user.verificationMethod !== "roster") return true;
  const row = await StudentRecord.findOne({ userId: user._id, collegeId: user.collegeId,
    email: user.email, enrollmentNumber: user.enrollmentNumber }).lean();
  return !!row && eligible(row) && !!await College.exists({ _id: user.collegeId, active: true });
}
