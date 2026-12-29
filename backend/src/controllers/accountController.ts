import College from "../models/College.ts";
import Item from "../models/Item.ts";
import User from "../models/User.ts";
import { session, subject } from "../services/session.ts";
import type { Handler } from "../types/http.ts";
import { isObjectId, isText } from "../validation.ts";

export const colleges: Handler = async (req, res) => {
  if (!subject(req, "enroll")) return res.status(401).json({ message: "Verify your email again." });
  return res.json(await College.find({ active: true }).select("name").sort("name"));
};

export const enroll: Handler = async (req, res) => {
  const email = subject(req, "enroll");
  if (!email) return res.status(401).json({ message: "Verify your email again." });
  const { name, collegeId, enrollmentNumber, course, graduationYear } = req.body ?? {};
  const year = new Date().getFullYear();
  if (!isText(name) || name.length > 100 || !isText(course) || course.length > 100 ||
      !isText(enrollmentNumber) || !/^[a-z0-9][a-z0-9./_-]{0,49}$/i.test(enrollmentNumber.trim()) ||
      typeof graduationYear !== "number" || !Number.isInteger(graduationYear) ||
      graduationYear < year - 1 || graduationYear > year + 10 ||
      !isObjectId(collegeId) ||
      !await College.exists({ _id: collegeId, active: true })) {
    return res.status(400).json({ message: "Check your college, course, enrollment number and graduation year." });
  }
  const identity = { collegeId, enrollmentNumber: enrollmentNumber.trim().toUpperCase() };
  // Retain the original MongoDB ID and listing ownership for password-era accounts.
  const user = await User.findOneAndUpdate({ email, collegeId: null }, {
    $set: { ...identity, name: name.trim(), course: course.trim(), graduationYear, isEmailVerified: true,
      role: "student", verificationStatus: "unverified" },
    $unset: { password: 1 },
  }, { upsert: true, returnDocument: "after", strict: false }).catch(err => {
    if (err.code !== 11000) throw err;
    return null;
  });
  if (!user) return res.status(409).json({ message: "Already enrolled. Sign in again." });
  if (await User.exists({ ...identity, _id: { $ne: user._id } })) {
    await User.updateMany({ ...identity, verificationStatus: "unverified" }, { verificationStatus: "review" });
  }
  await Item.updateMany({ owner: user._id, collegeId: null }, { collegeId });
  return session(res, user.id);
};

export const profile: Handler = async (req, res) => {
  const { id } = res.locals.user;
  if (req.method === "PUT") {
    const name = req.body?.name;
    if (!isText(name) || name.length > 100 || Object.keys(req.body).some(key => key !== "name")) {
      return res.status(400).json({ message: "Only your display name can be edited." });
    }
    await User.updateOne({ _id: id }, { name: name.trim() });
  }
  const user = await User.findById(id).select("name email collegeId course graduationYear verificationStatus verificationReason").lean();
  if (!user) return res.sendStatus(401);
  const college = await College.findById(user.collegeId);
  return res.json({ ...user, id, college: college?.name, role: res.locals.user.role });
};
