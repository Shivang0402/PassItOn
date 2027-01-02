import User from "../models/User.ts";
import type { Handler } from "../types/http.ts";
import { isObjectId } from "../validation.ts";

export const directory: Handler = async (_req, res) => {
  const staff = await User.find({
    collegeId: res.locals.user.collegeId,
    role: { $in: ["moderator", "admin"] },
    verificationStatus: "verified",
    isEmailVerified: true,
  })
    .select("name role")
    .sort("name _id")
    .lean();
  return res.json(staff);
};

export const setRole: Handler = async (req, res) => {
  const { id } = req.params;
  const role = req.body?.role;
  if (
    !isObjectId(id) ||
    (role !== "student" && role !== "moderator") ||
    Object.keys(req.body).length !== 1
  ) {
    return res
      .status(400)
      .json({ message: "Provide a member ID and a student or moderator role." });
  }
  const actor = res.locals.user;
  if (id.toLowerCase() === actor.id) {
    return res.status(403).json({ message: "You cannot change your own role." });
  }
  const member = await User.findOneAndUpdate(
    {
      _id: id,
      collegeId: actor.collegeId,
      role: { $in: ["student", "moderator", null] },
      ...(role === "moderator" && {
        verificationStatus: "verified",
        isEmailVerified: true,
        verificationMethod: "roster",
      }),
    },
    { $set: { role }, $push: { reviewHistory: { actor: actor.id, action: "role:" + role } } },
    { returnDocument: "after", runValidators: true },
  ).select("role");
  if (!member) return res.status(404).json({ message: "No eligible member found." });
  return res.json({ id: member.id, role: member.role });
};
