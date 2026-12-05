import jwt from "jsonwebtoken";
import User from "../models/User.js";

async function authenticate(req) {
  const token = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.split(" ")[1] : null;
  if (!token) return { error: "Please sign in first." };
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  if (!["google", "password"].includes(decoded.provider)) return { error: "Please sign in again." };
  const user = await User.findById(decoded.id).select("-password");
  if (!user) return { error: "Account not found." };
  return { user };
}

export async function optionalAuth(req, res, next) {
  if (!req.headers.authorization) {
    req.user = null;
    return next();
  }
  try {
    const result = await authenticate(req);
    if (result.error) return res.status(401).json({ message: result.error });
    req.user = result.user;
    next();
  } catch {
    return res.status(401).json({ message: "Your session is invalid. Please sign in again." });
  }
}

export async function protect(req, res, next) {
  try {
    const result = await authenticate(req);
    if (result.error) return res.status(401).json({ message: result.error });
    req.user = result.user;
    next();
  } catch {
    return res.status(401).json({ message: "Your session is invalid. Please sign in again." });
  }
}
