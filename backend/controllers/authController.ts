import { isText, type Handler } from "../src/http.ts";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { Types } from "mongoose";
import User from "../models/User.ts";

import JWT_SECRET from "../src/secret.ts";
const JWT_EXPIRES = "7d";

// Only these fields enter the token. MongoDB uses ObjectId for a user's ID.
type TokenUser = {
  _id: Types.ObjectId;
  name: string;
  email: string;
};

// The first colon types the parameter. The second gives the return type.
function createToken(user: TokenUser): string {
  const payload = { id: user._id, name: user.name, email: user.email };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

// ": Handler" lets TypeScript infer the types of req and res.
export const register: Handler = async (req, res) => {
  try {
    // "??" uses the empty object only when the request body is null or undefined.
    const { name, email, password } = req.body ?? {};
    if (!isText(name) || !isText(email) || typeof password !== "string" || !password) {
      return res
        .status(400)
        .json({ message: "Name, email, and password are required." });
    }

    const existingUser = await User.findOne({ email: email.trim().toLowerCase() });
    if (existingUser) {
      return res
        .status(409)
        .json({ message: "This email is already registered." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
    });

    const token = createToken(user);
    return res.json({
      user: { id: user._id, name: user.name, email: user.email },
      token,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to register user." });
  }
};

export const login: Handler = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!isText(email) || typeof password !== "string" || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const token = createToken(user);
    return res.json({
      user: { id: user._id, name: user.name, email: user.email },
      token,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to login." });
  }
};

export const getMe: Handler = async (req, res) => {
  try {
    const user = await User.findById(res.locals.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.json({
      id: user._id,
      name: user.name,
      email: user.email,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Unable to load profile." });
  }
};

export const updateMe: Handler = async (req, res) => {
  try {
    const { name, email } = req.body ?? {};
    if (!isText(name) || !isText(email)) {
      return res.status(400).json({ message: "Name and email are required." });
    }

    const user = await User.findById(res.locals.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const existingEmail = await User.findOne({
      email: email.trim().toLowerCase(),
      _id: { $ne: user._id },
    });
    if (existingEmail) {
      return res
        .status(409)
        .json({ message: "Email is already used by another account." });
    }

    user.name = name.trim();
    user.email = email.trim().toLowerCase();
    await user.save();

    return res.json({ id: user._id, name: user.name, email: user.email, token: createToken(user) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to update profile." });
  }
};
