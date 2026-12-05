import { Router } from "express";
import Item from "../models/Item.js";
import { optionalAuth, protect } from "../middleware/auth.js";
const router = Router();

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RESOLVED_STATUSES = ["handed", "received", "returned"];
const ALLOWED_STATUSES = ["open", "handed", "received", "returned", "closed"];

const isAllowedImage = (value) => {
  if (!value) return true;
  if (/^https?:\/\/\S+$/i.test(value)) return true;
  return /^data:image\/(png|jpe?g);base64,[A-Za-z0-9+/=]+$/i.test(value);
};

function validateItemPayload(body) {
  const { title, description, type, category, location, date, imageUrl, contact } = body;
  const trimmedContact = typeof contact === "string" ? contact.trim() : "";
  if (![title, description, type, category, location, date, trimmedContact].every(Boolean)) {
    return { error: "Please complete all required fields." };
  }
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedContact);
  if (!isEmail && trimmedContact.replace(/\D/g, "").length > 10) {
    return { error: "Phone number can have at most 10 digits." };
  }
  if (!["lost", "found"].includes(type)) {
    return { error: "Choose lost or found." };
  }
  if (imageUrl && !isAllowedImage(imageUrl)) {
    return { error: "Only PNG or JPG images are supported." };
  }
  if (imageUrl && imageUrl.length > 7 * 1024 * 1024) {
    return { error: "Image is too large. Please choose a PNG or JPG under 5 MB." };
  }
  return {
    data: {
      title,
      description,
      type,
      category,
      location,
      date,
      imageUrl: imageUrl || "",
      contact: trimmedContact
    }
  };
}

router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (req.query.status === "resolved") {
      filter.status = { $in: RESOLVED_STATUSES };
    } else if (["handed", "received", "returned", "closed"].includes(req.query.status)) {
      filter.status = req.query.status;
    } else {
      filter.status = { $nin: [...RESOLVED_STATUSES, "closed"] };
    }
    if (["lost", "found"].includes(req.query.type)) filter.type = req.query.type;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.q?.trim()) {
      const pattern = escapeRegex(req.query.q.trim());
      filter.$or = [
        { title: { $regex: pattern, $options: "i" } },
        { description: { $regex: pattern, $options: "i" } },
        { location: { $regex: pattern, $options: "i" } },
        { category: { $regex: pattern, $options: "i" } }
      ];
    }
    const items = await Item.find(filter).populate("owner", "name").sort({ createdAt: -1 }).limit(100);
    res.json(items);
  } catch (error) { res.status(500).json({ message: "Could not load items.", detail: error.message }); }
});

router.get("/mine", protect, async (req, res) => {
  const items = await Item.find({ owner: req.user._id }).populate("owner", "name").sort({ createdAt: -1 });
  res.json(items);
});

router.post("/", optionalAuth, async (req, res) => {
  try {
    const { error, data } = validateItemPayload(req.body);
    if (error) return res.status(400).json({ message: error });
    const item = await Item.create({ ...data, owner: req.user?._id || null });
    res.status(201).json(item);
  } catch (error) { res.status(500).json({ message: "Could not save report.", detail: error.message }); }
});

router.get("/:id", async (req, res) => {
  try {
    const item = await Item.findById(req.params.id).populate("owner", "name");
    if (!item) return res.status(404).json({ message: "Item not found." });
    res.json(item);
  } catch { res.status(400).json({ message: "Invalid item ID." }); }
});

async function updateExistingItem(req, res) {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: "Item not found." });
    if (String(item.owner) !== String(req.user._id) && req.user.role !== "admin")
      return res.status(403).json({ message: "You cannot edit this report." });
    const { error, data } = validateItemPayload(req.body);
    if (error) return res.status(400).json({ message: error });
    const updated = await Item.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      { new: true, runValidators: true }
    ).populate("owner", "name");
    res.json(updated);
  } catch (error) { res.status(400).json({ message: "Could not update report.", detail: error.message }); }
}

router.put("/:id", protect, updateExistingItem);
router.patch("/:id", protect, updateExistingItem);

router.patch("/:id/status", protect, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: "Item not found." });
    if (String(item.owner) !== String(req.user._id) && req.user.role !== "admin")
      return res.status(403).json({ message: "You cannot update this report." });
    const nextStatus = String(req.body?.status || "").trim().toLowerCase();
    if (!ALLOWED_STATUSES.includes(nextStatus))
      return res.status(400).json({ message: "Invalid status." });
    const updated = await Item.findByIdAndUpdate(
      req.params.id,
      { $set: { status: nextStatus } },
      { new: true, runValidators: true }
    ).populate("owner", "name");
    res.json(updated);
  } catch (error) { res.status(400).json({ message: "Could not update status.", detail: error.message }); }
});
export default router;
