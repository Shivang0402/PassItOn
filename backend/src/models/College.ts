import mongoose from "mongoose";

export default mongoose.model(
  "College",
  new mongoose.Schema({
    name: { type: String, required: true, unique: true, trim: true },
    active: { type: Boolean, default: true },
  }),
);
