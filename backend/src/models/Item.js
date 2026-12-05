import mongoose from "mongoose";

const itemSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 90 },
  description: { type: String, required: true, maxlength: 1200 },
  type: { type: String, enum: ["lost", "found"], required: true },
  category: { type: String, required: true },
  location: { type: String, required: true },
  date: { type: Date, required: true },
  imageUrl: { type: String, default: "" },
  contact: { type: String, required: true },
  status: { type: String, enum: ["open", "handed", "received", "returned", "closed"], default: "open" },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

export default mongoose.model("Item", itemSchema);
