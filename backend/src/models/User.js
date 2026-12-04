import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  googleId: { type: String, unique: true, sparse: true },
  password: { type: String, minlength: 6, select: false },
  role: { type: String, enum: ["user", "admin"], default: "user" },
  resetCodeHash: { type: String, default: null, select: false },
  resetCodeExpires: { type: Date, default: null, select: false }
}, { timestamps: true });

export default mongoose.model("User", userSchema);
