const Item = require("../models/Item.js");

exports.getAllItems = async (req, res) => {
  try {
    const filter = { status: "available" };
    const term = String(req.query.q || "").trim().slice(0, 100);
    if (term) {
      const pattern = new RegExp(RegExp.escape(term), "i");
      filter.$or = ["title", "description", "ownerName"].map(key => ({ [key]: pattern }));
    }
    if (req.query.before) {
      if (!/^[a-f0-9]{24}$/i.test(req.query.before)) {
        return res.status(400).json({ message: "Invalid cursor." });
      }
      filter._id = { $lt: req.query.before };
    }
    const items = await Item.find(filter).select("-claimedBy -claimedByName")
      .sort({ _id: -1 }).limit(24);
    return res.json(items);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to load items." });
  }
};

exports.getMyItems = async (req, res) => {
  try {
    const items = await Item.find({ owner: req.user.id }).sort({
      createdAt: -1,
    });
    return res.json(items);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to load your listings." });
  }
};

exports.getClaimedItems = async (req, res) => {
  try {
    const items = await Item.find({ claimedBy: req.user.id }).sort({
      createdAt: -1,
    });
    return res.json(items);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to load claimed items." });
  }
};

const validPrice = value =>
  ["number", "string"].includes(typeof value) && String(value).trim() !== "" &&
  Number.isFinite(Number(value)) && Number(value) >= 0;

exports.createItem = async (req, res) => {
  try {
    const { title, description, price } = req.body;
    if (!title?.trim() || !description?.trim() || !validPrice(price)) {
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
      owner: req.user.id,
      ownerName: req.user.name || "Unknown User",
    });

    return res.status(201).json(item);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: error.message || "Unable to add item." });
  }
};

exports.updateItem = async (req, res) => {
  try {
    const { title, description, price, status } = req.body;
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }
    if (item.owner.toString() !== req.user.id) {
      return res
        .status(403)
        .json({ message: "You can only edit your own items." });
    }

    const receiving = status === "received";
    if (status !== undefined && !receiving) {
      return res.status(400).json({ message: "Invalid status." });
    }
    const changes = {};
    if (receiving) {
      changes.status = "received";
    } else {
      if (price !== undefined && !validPrice(price)) {
        return res.status(400).json({ message: "Invalid price." });
      }
      if (title !== undefined) changes.title = title;
      if (description !== undefined) changes.description = description;
      if (price !== undefined) changes.price = Number(price);
      if (req.file) changes.imageUrl = "/uploads/" + req.file.filename;
    }
    const updated = await Item.findOneAndUpdate(
      { _id: item._id, owner: req.user.id, status: receiving ? "claimed" : "available" },
      { $set: changes }, { returnDocument: "after", runValidators: true }
    );
    if (!updated) return res.status(409).json({ message: "Listing status changed." });
    return res.json(updated);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Unable to update item." });
  }
};

exports.claimItem = async (req, res) => {
  try {
    const item = await Item.findOneAndUpdate(
      { _id: req.params.id, status: "available", owner: { $ne: req.user.id } },
      { $set: { status: "claimed", claimedBy: req.user.id, claimedByName: req.user.name } },
      { returnDocument: "after" }
    );
    if (!item) return res.status(409).json({ message: "This listing cannot be reserved." });
    return res.json(item);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Unable to claim item." });
  }
};
