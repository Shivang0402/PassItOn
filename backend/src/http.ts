// "import type" brings in a type for the compiler. Node removes it at runtime.
import type { RequestHandler } from "express";

// A type describes the fields an object must have.
type Session = { id: string; name: string; email: string };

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

export function isSession(value: unknown): value is Session {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "string" &&
    "name" in value && typeof value.name === "string" &&
    "email" in value && typeof value.email === "string";
}
