import type { Response, Request } from "express";
import jwt from "jsonwebtoken";
import secret from "../config/secret.ts";

export const cookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export function subject(req: Pick<Request, "headers">, audience: string) {
  const token = req.headers.cookie
    ?.split(/;\s*/)
    .find((v) => v.startsWith("passiton="))
    ?.slice(9);
  if (!token) return;
  try {
    const payload = jwt.verify(token, secret, { audience, algorithms: ["HS256"] });
    if (typeof payload !== "string") return payload.sub;
  } catch {
    return;
  }
}

export function session(res: Response, id: string, onboarding = false) {
  const seconds = onboarding ? 900 : 7 * 86400;
  const token = jwt.sign({}, secret, {
    subject: id,
    audience: onboarding ? "enroll" : "market",
    expiresIn: seconds,
  });
  res.cookie("passiton", token, { ...cookie, maxAge: seconds * 1000 });
  return res.json({
    onboarding,
    support: onboarding ? process.env.ROSTER_SUPPORT_EMAIL : undefined,
  });
}
