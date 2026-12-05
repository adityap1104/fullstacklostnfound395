import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./src/routes/authRoutes.js";
import itemRoutes from "./src/routes/itemRoutes.js";

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const host = (req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim();
  const protocol = (req.get("x-forwarded-proto") || req.protocol).split(",")[0].trim();
  const sameOrigin = (origin) => {
    if (!host) return false;
    try {
      return new URL(origin).origin === `${protocol}://${host}`;
    } catch {
      return false;
    }
  };

  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || sameOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin is not allowed"));
    }
  })(req, res, next);
});
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "Findly API" }));
app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);

export default app;
