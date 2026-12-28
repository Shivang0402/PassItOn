import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import type { Response } from "express";
import { isText, type Handler } from "../src/http.ts";
import secret from "../src/secret.ts";
import { cookie, subject } from "../middleware/auth.ts";
import { sendCode } from "../src/mail.ts";
import { Otp, Rate } from "../models/Otp.ts";
import User from "../models/User.ts";
import College from "../models/College.ts";
import Item from "../models/Item.ts";

function address(value: unknown) {
  if (isText(value) && value.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(value.trim())) {
    return value.trim().toLowerCase();
  }
}

function digest(email: string, code: string) {
  return createHmac("sha256", secret).update(JSON.stringify(["otp", email, code])).digest("hex");
}

async function allowed(key: string, limit: number) {
  const hour = Math.floor(Date.now() / 3600000);
  const row = await Rate.findByIdAndUpdate(hour + ":" + key, {
    $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((hour + 1) * 3600000) },
  }, { upsert: true, returnDocument: "after" });
  return (row.count ?? 0) <= limit;
}

export const requestCode: Handler = async (req, res) => {
  const email = address(req.body?.email);
  if (!email) return res.status(400).json({ message: "Enter a valid email." });
  if (!await allowed("ip:" + req.ip, 60) || !await allowed(email, 10)) {
    return res.status(429).json({ message: "Too many requests. Try again next hour." });
  }
  const code = String(randomInt(1000000)).padStart(6, "0");
  const hash = digest(email, code);
  const now = Date.now();
  try {
    // The unique email key also serializes concurrent requests during cooldown.
    await Otp.updateOne({ _id: email, sentAt: { $lte: new Date(now - 60000) } }, {
      digest: hash, attempts: 5, sentAt: new Date(now), expiresAt: new Date(now + 300000),
    }, { upsert: true });
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) throw err;
    return res.status(429).json({ message: "Wait one minute before requesting another code." });
  }
  try {
    await sendCode(email, code);
  } catch {
    await Otp.deleteOne({ _id: email, digest: hash });
    return res.status(503).json({ message: "Could not send email. Please try again later." });
  }
  return res.json({ ok: true });
};

function session(res: Response, id: string, onboarding = false) {
  const seconds = onboarding ? 900 : 7 * 86400;
  const token = jwt.sign({}, secret, {
    subject: id, audience: onboarding ? "enroll" : "market", expiresIn: seconds,
  });
  res.cookie("passiton", token, { ...cookie, maxAge: seconds * 1000 });
  return res.json({ onboarding });
}

export const verify: Handler = async (req, res) => {
  const email = address(req.body?.email);
  const code = req.body?.code;
  if (!email || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: "Enter your email and six-digit code." });
  }
  const row = await Otp.findOneAndUpdate({
    _id: email, attempts: { $gt: 0 }, expiresAt: { $gt: new Date() },
  }, { $inc: { attempts: -1 } });
  // Only one concurrent verification can consume the digest. Keep sentAt for cooldown.
  if (!row || !timingSafeEqual(Buffer.from(row.digest), Buffer.from(digest(email, code))) ||
      !(await Otp.updateOne({ _id: email, digest: row.digest, expiresAt: { $gt: new Date() } },
        { $set: { attempts: 0, digest: "" } })).modifiedCount) {
    return res.status(400).json({ message: "Invalid or expired code. Request a new one after five attempts." });
  }
  const user = await User.findOne({ email });
  if (!user?.collegeId || !user.isEmailVerified) return session(res, email, true);
  return session(res, user.id);
};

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
      !isText(collegeId) || !/^[a-f0-9]{24}$/i.test(collegeId) ||
      !await College.exists({ _id: collegeId, active: true })) {
    return res.status(400).json({ message: "Check your college, course, enrollment number and graduation year." });
  }
  const identity = { collegeId, enrollmentNumber: enrollmentNumber.trim().toUpperCase() };
  // Retain the original MongoDB ID and listing ownership for password-era accounts.
  const user = await User.findOneAndUpdate({ email, collegeId: null }, {
    $set: { ...identity, name: name.trim(), course: course.trim(), graduationYear, isEmailVerified: true },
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
  const user = await User.findById(id).select("name email collegeId course graduationYear verificationStatus").lean();
  if (!user) return res.sendStatus(401);
  const college = await College.findById(user.collegeId);
  return res.json({ ...user, id, college: college?.name });
};
