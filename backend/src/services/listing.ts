import { conditions, defaultImage } from "../models/Item.ts";
import { isText, validAmount } from "../validation.ts";

type ListingChanges = {
  title?: string;
  description?: string;
  price?: number;
  imageUrl?: string;
  imageUrls?: string[];
  condition?: typeof conditions[number];
  defects?: string;
  status?: "received";
};

// Return either the fields to save or a message explaining the invalid input.
export function readChanges(body: Record<string, unknown>): ListingChanges | string {
  const { status, title, description, price } = body;
  if (status === "received") return { status };
  if (status !== undefined) return "Invalid status.";

  const changes: ListingChanges = {};
  if (price !== undefined) {
    if (!validPrice(price)) return "Invalid price.";
    changes.price = Number(price);
  }
  if (title !== undefined) {
    if (!isText(title)) return "Invalid listing text.";
    changes.title = title;
  }
  if (description !== undefined) {
    if (!isText(description)) return "Invalid listing text.";
    changes.description = description;
  }
  return changes;
}

export function validPrice(value: unknown): boolean {
  // A form sends text, while JSON can send a number. Zero means free.
  if (typeof value !== "number" && !isText(value)) return false;
  const price = Number(value);
  return price === 0 || validAmount(price);
}

// Null entries consume new uploads. Retained URLs must belong to this listing.
export function productDetails(body: Record<string, unknown>, files: Express.Request["files"],
  existing: string[] = []): ListingChanges | string {
  const { condition, defects, imageOrder } = body;
  const changes: ListingChanges = {};
  if (condition !== undefined) {
    const selected = conditions.find(value => value === condition);
    if (!selected) return "Choose a valid condition.";
    changes.condition = selected;
  }
  if (defects !== undefined) {
    if (typeof defects !== "string" || defects.length > 500) return "Describe defects in 500 characters or fewer.";
    changes.defects = defects.trim();
  }
  const uploads = Array.isArray(files) ? files.map(f => "/uploads/" + f.filename) : [];
  if (imageOrder === undefined && !uploads.length) return changes;
  let urls = uploads;
  if (imageOrder !== undefined) {
    const invalid = "Check the photo selection and try again.";
    if (typeof imageOrder !== "string") return invalid;
    let order: unknown;
    try { order = JSON.parse(imageOrder); } catch { return invalid; }
    if (!Array.isArray(order) || order.length > 6) return invalid;
    const available = new Set(existing);
    urls = [];
    for (const entry of order) {
      const url = entry === null ? uploads.shift() : available.delete(entry) ? entry : undefined;
      if (!url) return invalid;
      urls.push(url);
    }
    if (uploads.length) return invalid;
  }
  return { ...changes, imageUrls: urls, imageUrl: urls[0] ?? defaultImage };
}
