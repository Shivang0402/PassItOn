import { demoCollege, demoAccounts } from "../services/demo.ts";
import { linkVerifiedStudent } from "../services/migrateStudent.ts";
import { canAccess } from "../services/membership.ts";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import secret from "../config/secret.ts";
import { allowed } from "../services/rateLimit.ts";
import { Otp } from "../models/Otp.ts";
import User from "../models/User.ts";
import { sendCode } from "../services/mail.ts";
import { cookie, session } from "../services/session.ts";
import type { Handler } from "../types/http.ts";
import { address } from "../validation.ts";

function digest(email: string, code: string) {
  return createHmac("sha256", secret)
    .update(JSON.stringify(["otp", email, code]))
    .digest("hex");
}

export const requestCode: Handler = async (req, res) => {
  const email = address(req.body?.email);
  if (!email) return res.status(400).json({ message: "Enter a valid email." });
  if (!(await allowed("ip:" + req.ip, 60)) || !(await allowed(email, 10))) {
    return res
      .status(429)
      .json({ message: "Too many requests. Try again next hour." });
  }
  const code = String(randomInt(1000000)).padStart(6, "0");
  const hash = digest(email, code);
  const now = Date.now();
  try {
    // The unique email key also serializes concurrent requests during cooldown.
    await Otp.updateOne(
      { _id: email, sentAt: { $lte: new Date(now - 60000) } },
      {
        digest: hash,
        attempts: 5,
        sentAt: new Date(now),
        expiresAt: new Date(now + 300000),
      },
      { upsert: true },
    );
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) throw err;
    return res
      .status(429)
      .json({ message: "Wait one minute before requesting another code." });
  }
  try {
    await sendCode(email, code);
  } catch {
    await Otp.deleteOne({ _id: email, digest: hash });
    return res
      .status(503)
      .json({ message: "Could not send email. Please try again later." });
  }
  return res.json({ ok: true });
};

export const verify: Handler = async (req, res) => {
  const email = address(req.body?.email);
  const code = req.body?.code;
  if (!email || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res
      .status(400)
      .json({ message: "Enter your email and six-digit code." });
  }
  if (!(await allowed("verify:" + req.ip, 120)))
    return res.status(429).json({ message: "Try again next hour." });
  const row = await Otp.findOneAndUpdate(
    {
      _id: email,
      attempts: { $gt: 0 },
      expiresAt: { $gt: new Date() },
    },
    { $inc: { attempts: -1 } },
  );
  // Only one concurrent verification can consume the digest. Keep sentAt for cooldown.
  if (
    !row ||
    !timingSafeEqual(
      Buffer.from(row.digest),
      Buffer.from(digest(email, code)),
    ) ||
    !(
      await Otp.updateOne(
        {
          _id: email,
          digest: row.digest,
          sentAt: row.sentAt,
          expiresAt: { $gt: new Date() },
        },
        { $set: { attempts: 0, digest: "" } },
      )
    ).modifiedCount
  ) {
    return res
      .status(400)
      .json({
        message:
          "Invalid or expired code. Request a new one after five attempts.",
      });
  }
  const user = await User.findOne({ email });
  if (
    user?.role === "student" &&
    user.isEmailVerified &&
    user.verificationStatus === "verified" &&
    user.verificationMethod !== "roster"
  )
    await linkVerifiedStudent(user.id, true);
  if (user && await canAccess(user)) return session(res, user.id);
  // Activation cannot relink an existing roster account or provision staff.
  if (user && (user.verificationMethod === "roster" || user.role !== "student")) {
    return res.status(403).json({
      message: "Your account does not have active access. Contact your college registrar.",
    });
  }
  return session(res, email, true);
};

export const logout: Handler = (_req, res) => {
  res.clearCookie("passiton", cookie).json({ ok: true });
};


export const demoLogin: Handler = async (req, res) => {
  const account = demoAccounts.find(entry => entry.key === (req.body?.account ?? req.body?.student));
  if (!account) return res.status(400).json({ message: "Choose a demo account." });
  if (!(await allowed("demo:" + req.ip, 120)))
    return res.status(429).json({ message: "Too many demo logins. Try again later." });
  const user = await User.findOne({
    _id: account.id, collegeId: demoCollege, role: account.role,
    email: account.key + "@demo.invalid", verificationMethod: "roster",
  });
  if (!user || !(await canAccess(user)))
    return res.status(403).json({ message: "This demo is unavailable." });
  return session(res, user.id);
};
