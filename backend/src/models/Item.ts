import mongoose, { type InferSchemaType } from "mongoose";
import { reviewHistory } from "./ReviewEvent.ts";

export const conditions = ["New", "Like new", "Good", "Fair", "Poor"] as const;
export const defaultImage = "../assets/sheet container.avif";

const RequestSchema = new mongoose.Schema({
  buyer: { type: mongoose.Schema.Types.ObjectId, required: true },
  buyerName: { type: String, required: true },
  revision: { type: Number, required: true },
  state: {
    type: String,
    enum: [
      "open",
      "accepted",
      "withdrawn",
      "declined",
      "expired",
      "cancelled",
      "completed",
      "no-show",
      "rejected",
    ],
    default: "open",
  },
  offers: [
    new mongoose.Schema(
      {
        author: { type: mongoose.Schema.Types.ObjectId, required: true },
        amount: { type: Number, required: true, min: 0 },
        at: { type: Date, default: Date.now },
      },
      { _id: false },
    ),
  ],
  acceptedAt: Date,
  endedAt: Date,
});

const pass = new mongoose.Schema({ digest: String, expiresAt: Date }, { _id: false });
const handover = new mongoose.Schema(
  {
    buyerPass: pass,
    sellerPass: pass,
    buyerAt: Date,
    sellerAt: Date,
    inspectedAt: Date,
    paidAt: Date,
    receivedAt: Date,
    closedAt: Date,
    closedBy: mongoose.Schema.Types.ObjectId,
  },
  { _id: false },
);

const issue = new mongoose.Schema({
  exchangeId: { type: mongoose.Schema.Types.ObjectId, required: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, required: true },
  reporter: { type: mongoose.Schema.Types.ObjectId, required: true },
  description: { type: String, required: true, maxlength: 1000 },
  openedAt: { type: Date, required: true },
  outcome: { type: String, enum: ["resume", "cancel"] },
  resolution: String,
  resolvedBy: mongoose.Schema.Types.ObjectId,
  resolvedAt: Date,
});

const ItemSchema = new mongoose.Schema(
  {
    reviewHistory,
    issues: { type: [issue], select: false, default: undefined },
    handover: { type: handover, select: false },
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: "College", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    condition: { type: String, enum: conditions },
    defects: { type: String, trim: true, maxlength: 500 },
    imageUrls: { type: [String], default: undefined },
    imageUrl: { type: String, default: defaultImage },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ownerName: { type: String, required: true },
    moderationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    revision: { type: Number, default: 0 },
    rejectionReason: { type: String, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", select: false },
    status: {
      type: String,
      enum: ["available", "claimed", "frozen", "received"],
      default: "available",
    },
    requests: { type: [RequestSchema], select: false, default: undefined },
    proposedSlots: { type: [mongoose.Schema.Types.ObjectId], default: undefined, select: false },
    appointment: new mongoose.Schema({
      _id: { type: mongoose.Schema.Types.ObjectId, required: true },
      deskId: { type: mongoose.Schema.Types.ObjectId, required: true },
      slotId: { type: mongoose.Schema.Types.ObjectId, required: true },
      seat: { type: Number, required: true },
      startsAt: { type: Date, required: true },
      endsAt: { type: Date, required: true },
    }),
    reservationId: mongoose.Schema.Types.ObjectId,
    expiresAt: Date,
    agreedPrice: Number,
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
ItemSchema.index({ status: 1, expiresAt: 1 });
ItemSchema.index({ collegeId: 1, "requests.buyer": 1 });
ItemSchema.index({ collegeId: 1, "appointment._id": 1 });
ItemSchema.index({ collegeId: 1, "issues.exchangeId": 1 });

ItemSchema.index(
  { "appointment.slotId": 1, "appointment.seat": 1 },
  {
    unique: true,
    partialFilterExpression: { "appointment.slotId": { $exists: true } },
  },
);
ItemSchema.index({ collegeId: 1, reservationId: 1 });

export type ItemRecord = InferSchemaType<typeof ItemSchema>;
export default mongoose.model("Item", ItemSchema);
