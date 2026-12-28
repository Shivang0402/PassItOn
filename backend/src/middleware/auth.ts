import type { RequestHandler } from "express";
import User from "../models/User.ts";
import { subject } from "../services/session.ts";

const auth: RequestHandler = async (req, res, next) => {
  const id = subject(req, "market");
  const user = id && await User.findById(id);
  if (!user || !user.collegeId || !user.isEmailVerified) {
    return res.status(401).json({ message: "Sign in again." });
  }
  res.locals.user = { id: user.id, name: user.name, email: user.email, collegeId: String(user.collegeId) };
  next();
};

export default auth;
