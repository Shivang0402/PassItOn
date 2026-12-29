// "import type" brings in a type for the compiler. Node removes it at runtime.
import type { RequestHandler } from "express";
import type { Role } from "../models/User.ts";

// A type describes the fields an object must have.
type Session = {
  id: string;
  name: string;
  email: string;
  collegeId: string;
  role: Role;
  verified: boolean;
};

// Each key is a string. Its value is unknown until we check it.
type Input = Record<string, unknown>;

// Express takes these types in order. Naming them here keeps controllers short.
export type Handler = RequestHandler<
  Record<string, string>, // URL parameters such as req.params.id
  unknown,                // response body varies by endpoint
  Input,                  // req.body
  Input,                  // req.query
  { user: Session }       // auth middleware sets res.locals.user on protected routes
>;

// "value is string" tells TypeScript that a true result makes value safe to trim.
export function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
