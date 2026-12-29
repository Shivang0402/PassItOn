import { isText, type Handler } from "../types/http.ts";
import Item from "../models/Item.ts";

function validPrice(value: unknown): boolean {
  // A form sends text, while JSON can send a number. Zero means free.
  if (typeof value !== "number" && !isText(value)) return false;
  const price = Number(value);
  return Number.isFinite(price) && price >= 0;
}

export const createItem: Handler = async (req, res) => {
  try {
    const { title, description, price } = req.body ?? {};
    if (!isText(title) || !isText(description) || !validPrice(price)) {
      return res
        .status(400)
        .json({ message: "Title, description, and price are required." });
    }

    let imageUrl = "../assets/sheet container.avif";
    if (req.file) {
      imageUrl = `/uploads/${req.file.filename}`;
    }

    const item = await Item.create({
      title: title.trim(),
      description: description.trim(),
      price: Number(price),
      imageUrl,
      collegeId: res.locals.user.collegeId,
      owner: res.locals.user.id,
      ownerName: res.locals.user.name || "Unknown User",
    });

    return res.status(201).json(item);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Unable to add item." });
  }
};

// A "?" after a field name means the caller may leave that field out.
type ListingChanges = {
  title?: string;
  description?: string;
  price?: number;
  imageUrl?: string;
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
    const item = await Item.findOne({ _id: req.params.id, collegeId: res.locals.user.collegeId });
    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }
    if (item.owner.toString() !== res.locals.user.id) {
      return res
        .status(403)
        .json({ message: "You can only edit your own items." });
    }

    const changes = readChanges(req.body ?? {});
    // After this early return, TypeScript knows changes is a ListingChanges object.
    if (typeof changes === "string") {
      return res.status(400).json({ message: changes });
    }
    if (req.file && !changes.status) changes.imageUrl = "/uploads/" + req.file.filename;

    if (!Object.keys(changes).length || (req.file && changes.status)) {
      return res.status(400).json({ message: "Provide listing changes or a status update." });
    }
    // Check the status again in the write in case someone just reserved the item.
    const requiredStatus = changes.status === "received" ? "claimed" : "available";
    const updated = await Item.findOneAndUpdate(
      { collegeId: res.locals.user.collegeId, _id: item._id, owner: res.locals.user.id, status: requiredStatus },
      changes.status ? { $set: changes } : {
        $set: { ...changes, moderationStatus: "pending", rejectionReason: "" },
        $unset: { reviewedBy: 1 }, $inc: { revision: 1 },
      }, { returnDocument: "after", runValidators: true }
    );
    if (!updated) return res.status(409).json({ message: "Listing status changed." });
    return res.json(updated);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Unable to update item." });
  }
};

export const claimItem: Handler = async (req, res) => {
  try {
    const item = await Item.findOneAndUpdate(
      { collegeId: res.locals.user.collegeId, _id: req.params.id, status: "available", moderationStatus: "approved", owner: { $ne: res.locals.user.id } },
      { $set: { status: "claimed", claimedBy: res.locals.user.id, claimedByName: res.locals.user.name } },
      { returnDocument: "after" }
    );
    if (!item) return res.status(409).json({ message: "This listing cannot be reserved." });
    return res.json(item);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Unable to claim item." });
  }
};
