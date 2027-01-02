import mongoose from "mongoose";

const desk = new mongoose.Schema({
  collegeId: { type: mongoose.Schema.Types.ObjectId, required: true },
  name: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  weekdays: [Number],
  opensAt: { type: String, required: true },
  closesAt: { type: String, required: true },
  timeZone: { type: String, default: "Asia/Kolkata" },
  slots: [
    {
      startsAt: { type: Date, required: true },
      endsAt: { type: Date, required: true },
      capacity: { type: Number, required: true },
    },
  ],
});
desk.index({ collegeId: 1, name: 1 }, { unique: true });
desk.index({ collegeId: 1, "slots._id": 1 });
export default mongoose.model("Desk", desk);
