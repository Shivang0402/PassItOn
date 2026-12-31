import College from "../models/College.ts";
import { allowed } from "../services/rateLimit.ts";
import { activate } from "../services/activation.ts";
import { enrollment } from "../services/membership.ts";
import User from "../models/User.ts";
import { session, subject } from "../services/session.ts";
import type { Handler } from "../types/http.ts";
import { isText } from "../validation.ts";

export const enroll: Handler = async (req, res) => {
  const email = subject(req, "enroll");
  if (!email)
    return res.status(401).json({ message: "Verify your email again." });
  if (
    !(await allowed("enroll-ip:" + req.ip, 100)) ||
    !(await allowed("enroll:" + email, 8))
  )
    return res
      .status(429)
      .json({ message: "Too many attempts. Try again next hour." });
  const number = enrollment(req.body?.enrollmentNumber);
  if (number) {
    try {
      const id = await activate(email, number);
      if (id) return session(res, id);
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  return res
    .status(400)
    .json({
      message:
        "We couldn't match an active student record. Check your enrollment number or try another email.",
    });
};

export const profile: Handler = async (req, res) => {
  const { id } = res.locals.user;
  if (req.method === "PUT") {
    const name = req.body?.name;
    if (
      !isText(name) ||
      name.length > 100 ||
      Object.keys(req.body).some((key) => key !== "name")
    ) {
      return res
        .status(400)
        .json({ message: "Only your display name can be edited." });
    }
    await User.updateOne({ _id: id }, { name: name.trim() });
  }
  const user = await User.findById(id)
    .select(
      "name email collegeId course graduationYear verificationStatus verificationReason",
    )
    .lean();
  if (!user) return res.sendStatus(401);
  const college = await College.findById(user.collegeId);
  return res.json({
    ...user,
    id,
    college: college?.name,
    role: res.locals.user.role,
  });
};
