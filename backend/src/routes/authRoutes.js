import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";

const router = Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const makeToken = (id, provider) => jwt.sign({ id, provider }, process.env.JWT_SECRET, { expiresIn: "7d" });
const hashResetCode = (code) => crypto.createHash("sha256").update(String(code)).digest("hex");
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });

router.post("/register", async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password || "";
    if (!name || !email || !password) return res.status(400).json({ message: "Please complete every field." });
    if (!emailPattern.test(email)) return res.status(400).json({ message: "Please enter a valid email address." });
    if (password.length < 6) return res.status(400).json({ message: "Password must contain at least 6 characters." });
    if (await User.findOne({ email })) return res.status(409).json({ message: "An account with this email already exists." });

    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
    res.status(201).json({ token: makeToken(user._id, "password"), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "An account with this email already exists." });
    console.error("Could not create account:", error.message);
    res.status(500).json({ message: "Could not create account." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password || "";
    if (!email || !password) return res.status(400).json({ message: "Please enter your email and password." });
    const user = await User.findOne({ email }).select("+password");
    if (!user?.password || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    res.json({ token: makeToken(user._id, "password"), user: publicUser(user) });
  } catch (error) {
    console.error("Could not sign in:", error.message);
    res.status(500).json({ message: "Could not sign in." });
  }
});

router.post("/google", async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(503).json({ message: "Google sign-in is not configured on the server." });
  }

  const { credential } = req.body || {};
  if (typeof credential !== "string" || !credential) {
    return res.status(400).json({ message: "A Google sign-in credential is required." });
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ message: "Google sign-in could not be verified. Please try again." });
  }

  const email = payload?.email?.trim().toLowerCase();
  const googleId = payload?.sub;
  const name = payload?.name?.trim() || email?.split("@")[0];
  if (!email || !googleId || !name || payload.email_verified !== true) {
    return res.status(401).json({ message: "Use a Google account with a verified email address." });
  }

  try {
    let user = await User.findOne({ googleId });
    const emailOwner = await User.findOne({ email });
    if (emailOwner && user && String(emailOwner._id) !== String(user._id)) {
      return res.status(409).json({ message: "This email is already linked to another account." });
    }
    if (emailOwner?.googleId && emailOwner.googleId !== googleId) {
      return res.status(409).json({ message: "This email is linked to a different Google account." });
    }

    user = user || emailOwner || new User({ email, googleId });
    user.name = name;
    user.email = email;
    user.googleId = googleId;
    await user.save();

    res.json({
      token: makeToken(user._id, "google"),
      user: publicUser(user)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "This Google account is already linked to another account." });
    }
    console.error("Could not complete Google sign-in:", error.message);
    res.status(500).json({ message: "Could not complete Google sign-in." });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    if (!email) return res.status(400).json({ message: "Please enter your email address." });
    const user = await User.findOne({ email }).select("+password");
    if (!user) return res.status(404).json({ message: "No account found with this email address." });
    if (!user.password) return res.status(400).json({ message: "This account uses Google sign-in." });

    const code = String(crypto.randomInt(100000, 1000000));
    user.resetCodeHash = hashResetCode(code);
    user.resetCodeExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    console.log(`[Findly] Password reset code for ${email}: ${code}`);
    const response = { message: "Reset code generated. Enter it below within 15 minutes." };
    if (process.env.NODE_ENV !== "production") response.resetCode = code;
    res.json(response);
  } catch (error) {
    console.error("Could not start password reset:", error.message);
    res.status(500).json({ message: "Could not start password reset." });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const code = String(req.body.code || "").trim();
    const newPassword = req.body.newPassword || "";
    if (!email || !code || !newPassword) return res.status(400).json({ message: "Please complete every field." });
    if (newPassword.length < 6) return res.status(400).json({ message: "Password must contain at least 6 characters." });

    const user = await User.findOne({ email }).select("+password +resetCodeHash +resetCodeExpires");
    if (!user?.resetCodeHash || !user.resetCodeExpires ||
        user.resetCodeExpires.getTime() < Date.now() ||
        user.resetCodeHash !== hashResetCode(code)) {
      return res.status(400).json({ message: "Reset code is invalid or has expired." });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.resetCodeHash = null;
    user.resetCodeExpires = null;
    await user.save();
    res.json({ message: "Password updated. You can now sign in." });
  } catch (error) {
    console.error("Could not reset password:", error.message);
    res.status(500).json({ message: "Could not reset password." });
  }
});

export default router;
