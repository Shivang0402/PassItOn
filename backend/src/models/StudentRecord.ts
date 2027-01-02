import mongoose from "mongoose";

const id = mongoose.Schema.Types.ObjectId;
export const statuses = ["active", "inactive", "graduated"] as const;
const schema = new mongoose.Schema(
  {
    collegeId: { type: id, ref: "College", required: true },
    enrollmentNumber: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    department: { type: String, default: "" },
    graduationYear: { type: Number, required: true },
    status: { type: String, enum: statuses, required: true, default: "active" },
    userId: { type: id, ref: "User", default: null },
  },
  { timestamps: true },
);
schema.index({ collegeId: 1, enrollmentNumber: 1 }, { unique: true });
schema.index({ collegeId: 1, email: 1 }, { unique: true });
schema.index({ email: 1, enrollmentNumber: 1 });
schema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: "objectId" } } },
);
export const StudentRecord = mongoose.model("StudentRecord", schema);

const audit = new mongoose.Schema(
  {
    collegeId: { type: id, required: true },
    actor: { type: id, required: true },
    action: { type: String, required: true },
    results: [String],
  },
  { timestamps: true },
);
audit.index({ collegeId: 1, _id: -1 });
export const RosterEvent = mongoose.model("RosterEvent", audit);
