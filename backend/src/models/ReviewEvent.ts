import { Schema } from "mongoose";

export const reviewHistory = {
  type: [
    new Schema(
      {
        actor: { type: Schema.Types.ObjectId, required: true },
        action: { type: String, required: true },
        appointmentId: Schema.Types.ObjectId,
        revision: Number,
        reason: String,
        at: { type: Date, default: Date.now },
      },
      { _id: false },
    ),
  ],
  select: false,
  default: undefined,
};
