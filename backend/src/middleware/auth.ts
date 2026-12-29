import type { RequestHandler } from "express";
import User from "../models/User.ts";
import type { Role } from "../models/User.ts";
import type { Handler } from "../types/http.ts";
import { subject } from "../services/session.ts";

const auth: RequestHandler = async (req, res, next) => {
  const id = subject(req, "market");
  const user = id && await User.findById(id);
  if (!user || !user.collegeId || !user.isEmailVerified) {
    return res.status(401).json({ message: "Sign in again." });
  }
  res.locals.user = {
    id: user.id, name: user.name, email: user.email, collegeId: String(user.collegeId),
    role: user.role, verified: user.verificationStatus === "verified",
  };
  next();
};

export default auth;

export const requireVerified: Handler = (_req, res, next) => {
  if (!res.locals.user.verified) return res.status(403).json({ message: "College verification required." });
  next();
};

export function requireStaff(...allowed: Exclude<Role, "student">[]): Handler {
  return (_req, res, next) => {
    const user = res.locals.user;
    if (!user?.verified || user.role === "student" || !allowed.includes(user.role)) {
      return res.status(403).json({ message: "Staff permission required." });
    }
    next();
  };
}
