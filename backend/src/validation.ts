export function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isObjectId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
}

export function isRevision(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function matchRevision(revision: number) {
  return revision === 0 ? { $in: [0, null] } : revision;
}

export function address(value: unknown) {
  if (
    isText(value) &&
    value.length <= 254 &&
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(value.trim())
  ) {
    return value.trim().toLowerCase();
  }
}

export function validAmount(amount: unknown): amount is number {
  return (
    typeof amount === "number" &&
    amount > 0 &&
    Number.isSafeInteger(Math.round(amount * 100)) &&
    Math.round(amount * 100) / 100 === amount
  );
}

export function literalSearch(term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(escaped, "i");
}
