import mongoose from "mongoose";
import { pages } from "../config/notificationPages.ts";

const schema = new mongoose.Schema({
  collegeId: { type: mongoose.Schema.Types.ObjectId, required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, required: true },
  heading: { type: String, required: true },
  text: { type: String, required: true },
  details: [String],
  page: { type: String, enum: Object.keys(pages), required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
schema.index({ recipient: 1, collegeId: 1, _id: -1 });
schema.index({ recipient: 1, collegeId: 1, read: 1, _id: -1 });

export default mongoose.model("Notification", schema);
