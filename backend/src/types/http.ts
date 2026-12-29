import type { RequestHandler } from "express";
import type { Role } from "../models/User.ts";

type Session = {
  id: string;
  name: string;
  email: string;
  collegeId: string;
  role: Role;
  verified: boolean;
};

type Input = Record<string, unknown>;

export type Handler = RequestHandler<
  Record<string, string>,
  unknown,
  Input,
  Input,
  { user: Session }
>;
