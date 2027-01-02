import type { RequestHandler } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { createHash } from "node:crypto";
import { StudentRecord, RosterEvent, statuses } from "../models/StudentRecord.ts";
import { eligible } from "../services/membership.ts";
import { parseCsv, student } from "../services/roster.ts";
import { isObjectId, literalSearch } from "../validation.ts";
import type { Handler } from "../types/http.ts";

export const list: Handler = async (req, res) => {
  const { q, status, registered, page = "1" } = req.query;
  if (
    typeof page !== "string" ||
    !/^[1-9]\d{0,5}$/.test(page) ||
    (q !== undefined && (typeof q !== "string" || q.length > 100)) ||
    (status && !statuses.some((s) => s === status)) ||
    (registered && registered !== "yes" && registered !== "no")
  )
    return res.sendStatus(400);
  const search = typeof q === "string" && q ? literalSearch(q) : null;
  const filter = {
    collegeId: res.locals.user.collegeId,
    ...(search && { $or: [{ name: search }, { email: search }, { enrollmentNumber: search }] }),
    ...(status ? { status: status as (typeof statuses)[number] } : {}),
    ...(registered ? { userId: registered === "yes" ? { $ne: null } : null } : {}),
  };
  const rows = await StudentRecord.find(filter)
    .sort("enrollmentNumber")
    .skip((Number(page) - 1) * 25)
    .limit(26)
    .lean();
  return res.json({
    more: rows.length > 25,
    rows: rows.slice(0, 25).map((r) => ({ ...r, eligible: eligible(r) })),
  });
};

export const events: Handler = async (req, res) => {
  const before = req.query.before;
  if (before && !isObjectId(before)) return res.sendStatus(400);
  return res.json(
    await RosterEvent.find({
      collegeId: res.locals.user.collegeId,
      ...(before ? { _id: String(before) } : {}),
    })
      .sort("-_id")
      .limit(20),
  );
};

function conflict(res: Parameters<Handler>[1]) {
  return res
    .status(409)
    .json({ message: "Identity conflict or stale record. Refresh and check the details." });
}

export const save: Handler = async (req, res) => {
  const { collegeId, id: actor } = res.locals.user;
  const id = req.params.id;
  const data = student(req.body ?? {});
  if (!data || (id && (!isObjectId(id) || typeof req.body.updatedAt !== "string")))
    return res
      .status(400)
      .json({ message: "Check the name, email, enrollment number, department, year and status." });
  try {
    const saved = await mongoose.connection.transaction(async (session) => {
      const row = id
        ? await StudentRecord.findOne({ _id: id, collegeId }).session(session)
        : new StudentRecord({ collegeId });
      if (
        !row ||
        (id && row.updatedAt.toISOString() !== req.body.updatedAt) ||
        (row.userId && (row.email !== data.email || row.enrollmentNumber !== data.enrollmentNumber))
      )
        return false;
      const before = row.isNew ? "New" : row.enrollmentNumber + " " + row.status;
      row.set({
        ...data,
        department: data.department ?? row.department,
        status: data.status ?? row.status,
      });
      await row.save({ session });
      await RosterEvent.create(
        [
          {
            collegeId,
            actor,
            action: id ? "Edit" : "Add",
            results: [
              before + " → " + row.enrollmentNumber + " " + row.status + " (" + row.id + ")",
            ],
          },
        ],
        { session },
      );
      return true;
    });
    return saved ? res.json({ ok: true }) : conflict(res);
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return conflict(res);
    throw err;
  }
};

const receive = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 512 * 1024,
    files: 1,
    fields: 1,
    fieldSize: 100,
  },
}).single("file");

export const upload: RequestHandler = (req, res, next) => {
  receive(req, res, (error) => {
    if (
      error ||
      !req.file ||
      !/\.csv$/i.test(req.file.originalname) ||
      !["text/csv", "application/vnd.ms-excel", "application/csv", "text/plain"].includes(
        req.file.mimetype,
      )
    )
      return res.status(400).json({ message: "Choose a CSV file up to 512 KB." });
    next();
  });
};

export const batch: Handler = async (req, res) => {
  const { collegeId, id: actor } = res.locals.user;
  let input: ReturnType<typeof parseCsv>;
  try {
    input = parseCsv(req.file!.buffer);
  } catch (err) {
    return res.status(400).json({ message: (err as Error).message });
  }
  const valid = input.filter((r) => !!r);
  const emails = valid.map((r) => r.email);
  const numbers = valid.map((r) => r.enrollmentNumber);
  const preview = req.path.endsWith("/preview");
  try {
    const result = await mongoose.connection.transaction(async (session) => {
      const existing = await StudentRecord.find({
        collegeId,
        $or: [{ email: { $in: emails } }, { enrollmentNumber: { $in: numbers } }],
      })
        .session(session)
        .lean();
      const byEmail = new Map(existing.map((r) => [r.email, r]));
      const byNumber = new Map(existing.map((r) => [r.enrollmentNumber, r]));
      const rows = input.map((data, index) => {
        const line = index + 2;
        if (!data) return { line, error: "Invalid or missing fields" };
        const { enrollmentNumber, email } = data;
        if (
          numbers.indexOf(enrollmentNumber) !== numbers.lastIndexOf(enrollmentNumber) ||
          emails.indexOf(email) !== emails.lastIndexOf(email)
        )
          return { line, error: "Duplicate email or enrollment number" };
        const old = byNumber.get(enrollmentNumber);
        if (old !== byEmail.get(email)) return { line, error: "Email and enrollment conflict" };
        const values = {
          ...data,
          status: data.status ?? old?.status ?? "active",
          department: data.department ?? old?.department ?? "",
        };
        const changed =
          old &&
          (old.status !== values.status ||
            old.department !== values.department ||
            old.name !== values.name ||
            old.graduationYear !== values.graduationYear);
        return {
          line,
          values,
          previous: old,
          action: !old ? "Add" : changed ? "Update" : "Unchanged",
        };
      });
      const token = createHash("sha256")
        .update(JSON.stringify([collegeId, actor, rows]))
        .digest("hex");
      if (preview) return { token, rows };
      if (token !== req.body.token || rows.some((r) => r.error)) return;
      const additions = rows
        .filter((r) => r.action === "Add")
        .map((r) => ({ ...r.values, collegeId }));
      const updates = rows
        .filter((r) => r.action === "Update")
        .map((r) => ({
          updateOne: {
            filter: { _id: r.previous!._id, collegeId },
            update: { $set: r.values! },
          },
        }));
      if (additions.length) await StudentRecord.insertMany(additions, { session });
      if (updates.length) await StudentRecord.bulkWrite(updates, { session });
      await RosterEvent.create(
        [
          {
            collegeId,
            actor,
            action: "Import",
            results: rows.map(
              (r) => r.values!.enrollmentNumber + " " + r.action + " " + r.values!.status,
            ),
          },
        ],
        { session },
      );
      return {
        added: additions.length,
        updated: updates.length,
        unchanged: rows.length - additions.length - updates.length,
      };
    });
    return result ? res.json(result) : conflict(res);
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return conflict(res);
    throw err;
  }
};
