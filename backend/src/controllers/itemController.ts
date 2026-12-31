import Item, { conditions } from "../models/Item.ts";
import { removePhoto } from "../services/cloudinary.ts";
import { validAmount } from "../services/price.ts";
import type { Handler } from "../types/http.ts";
import { isText, matchRevision } from "../validation.ts";

function validPrice(value: unknown): boolean {
  // A form sends text, while JSON can send a number. Zero means free.
  if (typeof value !== "number" && !isText(value)) return false;
  const price = Number(value);
  return price === 0 || validAmount(price);
}

// Null entries consume new uploads. Retained URLs must belong to this listing.
function productDetails(body: Record<string, unknown>, files: Express.Request["files"],
  existing: string[] = []): ListingChanges | string {
  const { condition, defects, imageOrder } = body;
  const changes: ListingChanges = {};
  if (condition !== undefined) {
    const selected = conditions.find(value => value === condition);
    if (!selected)
      return "Choose a valid condition.";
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
  return { ...changes, imageUrls: urls, imageUrl: urls[0] ?? "../assets/sheet container.avif" };
}

export const createItem: Handler = async (req, res) => {
  try {
    const { title, description, price } = req.body ?? {};
    if (!isText(title) || !isText(description) || !validPrice(price)) {
      return res
        .status(400)
        .json({ message: "Title, description, and price are required." });
    }

    const details = productDetails(req.body, req.files);
    if (typeof details === "string") return res.status(400).json({ message: details });
    const item = await Item.create({
      title: title.trim(),
      description: description.trim(),
      price: Number(price),
      ...details,
      collegeId: res.locals.user.collegeId,
      owner: res.locals.user.id,
      ownerName: res.locals.user.name || "Unknown User",
    });

    return res.status(201).json(item);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Unable to add item." });
  }
};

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
function readChanges(body: Record<string, unknown>): ListingChanges | string {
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

export const updateItem: Handler = async (req, res) => {
  try {
    const { id, collegeId } = res.locals.user;
    const item = await Item.findOne({ _id: req.params.id, collegeId }).select(
      "owner imageUrl imageUrls revision",
    );
    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }
    if (!item.owner.equals(id)) {
      return res
        .status(403)
        .json({ message: "You can only edit your own items." });
    }

    const changes = readChanges(req.body ?? {});
    if (typeof changes === "string") {
      return res.status(400).json({ message: changes });
    }
    const existing = item.imageUrls ?? (item.imageUrl ? [item.imageUrl] : []);
    const details = productDetails(req.body ?? {}, req.files, existing);
    if (typeof details === "string") return res.status(400).json({ message: details });
    if (req.body?.revision !== undefined && String(item.revision ?? 0) !== String(req.body.revision))
      return res.status(409).json({ message: "This listing changed. Reopen it before editing." });
    Object.assign(changes, details);
    if (!Object.keys(changes).length || (changes.status && Object.keys(details).length)) {
      return res
        .status(400)
        .json({ message: "Provide listing changes or a status update." });
    }
    // Check the status again in the write in case someone just reserved the item.
    const requiredStatus =
      changes.status === "received" ? "claimed" : "available";
    const updated = await Item.findOneAndUpdate(
      {
        collegeId,
        _id: item._id,
        revision: matchRevision(item.revision ?? 0),
        owner: id,
        status: requiredStatus,
        reservationId: null,
      },
      changes.status
        ? { $set: changes }
        : {
            $set: {
              ...changes,
              moderationStatus: "pending",
              rejectionReason: "",
            },
            $push: { reviewHistory: { actor: id, action: "edited" } },
            $unset: { reviewedBy: 1 },
            $inc: { revision: 1 },
          },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated)
      return res.status(409).json({ message: "Listing status changed." });
    if (changes.imageUrls) {
      for (const url of existing) {
        if (!changes.imageUrls.includes(url)) void removePhoto(url);
      }
    }
    return res.json(updated);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Unable to update item." });
  }
};
