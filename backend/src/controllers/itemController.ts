import Item from "../models/Item.ts";
import { removePhoto } from "../services/cloudinary.ts";
import { productDetails, readChanges, validPrice } from "../services/listing.ts";
import type { Handler } from "../types/http.ts";
import { isText, matchRevision } from "../validation.ts";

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
