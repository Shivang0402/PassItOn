import mongoose from "mongoose";

export const Otp = mongoose.model(
  "Otp",
  new mongoose.Schema({
    _id: String,
    digest: { type: String, required: true },
    attempts: Number,
    sentAt: Date,
    expiresAt: { type: Date, expires: 0 },
  }),
);

export const Rate = mongoose.model(
  "Rate",
  new mongoose.Schema({
    _id: String,
    count: Number,
    expiresAt: { type: Date, expires: 0 },
  }),
);
