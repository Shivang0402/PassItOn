import mongoose, { type InferSchemaType } from "mongoose";

const ItemSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: "College", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, default: "../assets/sheet container.avif" },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ownerName: { type: String, required: true },
    moderationStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    revision: { type: Number, default: 0 },
    rejectionReason: { type: String, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", select: false },
    status: {
      type: String,
      enum: ["available", "claimed", "received"],
      default: "available",
    },
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    claimedByName: { type: String, default: "" },
  },
  { timestamps: true },
);

ItemSchema.index({ collegeId: 1, status: 1, moderationStatus: 1, _id: -1 });

// In a type, "typeof" reads the schema type so Mongoose can infer the fields.
export type ItemRecord = InferSchemaType<typeof ItemSchema>;
export default mongoose.model("Item", ItemSchema);
