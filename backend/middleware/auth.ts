import type { Request, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import secret from "../src/secret.ts";
import User from "../models/User.ts";

export const cookie = {
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/",
};

export function subject(req: Pick<Request, "headers">, audience: string) {
  const token = req.headers.cookie?.split(/;\s*/).find(v => v.startsWith("passiton="))?.slice(9);
  if (!token) return;
  try {
    const payload = jwt.verify(token, secret, { audience, algorithms: ["HS256"] });
    if (typeof payload !== "string") return payload.sub;
  } catch { return; }
}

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
