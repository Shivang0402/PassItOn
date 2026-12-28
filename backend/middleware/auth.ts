import type { RequestHandler } from "express";
import { isSession } from "../src/http.ts";
import jwt from "jsonwebtoken";

import JWT_SECRET from "../src/secret.ts";

const auth: RequestHandler = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authorization token missing" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (!isSession(payload)) {
      return res.status(401).json({ message: "Invalid token payload" });
    }
    res.locals.user = payload;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

export default auth;
