import { statuses } from "../models/StudentRecord.ts";
import { address } from "../validation.ts";
import { enrollment } from "./membership.ts";

export function student(input: Record<string, unknown>) {
  const enrollmentNumber = enrollment(input.enrollmentNumber);
  const email = address(input.email);
  const name = typeof input.name === "string" && input.name.trim();
  const department =
    input.department === undefined
      ? undefined
      : typeof input.department === "string"
        ? input.department.trim()
        : null;
  const year = input.graduationYear;
  const status = input.status;
  if (
    !enrollmentNumber ||
    !email ||
    !name ||
    name.length > 100 ||
    department === null ||
    (department?.length ?? 0) > 100 ||
    /[\x00-\x1F\x7F]/.test(name + (department ?? "") + email) ||
    (typeof year !== "string" && typeof year !== "number") ||
    !/^(19|20|21)\d\d$/.test(String(year)) ||
    (status !== undefined && !statuses.some((s) => s === status))
  )
    return;
  return {
    enrollmentNumber,
    email,
    name,
    department,
    graduationYear: Number(year),
    status: status as (typeof statuses)[number] | undefined,
  };
}

function fields(line: string) {
  const values: string[] = [];
  const pattern = /(?:"((?:[^"]|"")*)"|([^",]*)),/y;
  const source = line + ",";
  while (pattern.lastIndex < source.length) {
    const match = pattern.exec(source);
    if (!match) throw new Error("Malformed CSV quoting.");
    values.push((match[1]?.replaceAll('""', '"') ?? match[2]).trim());
    if (values.length > 6) throw new Error("Too many columns.");
  }
  return values;
}

export function parseCsv(buffer: Buffer) {
  const text = new TextDecoder("utf8", { fatal: true }).decode(buffer);
  if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(text)) throw new Error("Invalid CSV content.");
  const [first, ...lines] = text.trimEnd().split(/\r?\n/);
  const headers = fields(first);
  const required = ["enrollmentNumber", "name", "email", "graduationYear"];
  if (
    !required.every((h) => headers.includes(h)) ||
    new Set(headers).size !== headers.length ||
    headers.some((h) => ![...required, "department", "status"].includes(h))
  )
    throw new Error("Use the template headers. Department and status are optional.");
  if (!lines.length || lines.length > 1000)
    throw new Error("Provide 1 to 1,000 students per file.");
  return lines.map((line) => {
    const values = fields(line);
    return values.length === headers.length
      ? student(Object.fromEntries(headers.map((h, i) => [h, values[i]])))
      : undefined;
  });
}
