import app from "../backend/app.js";
import connectToDatabase from "../backend/src/database.js";

const requiredEnvironment = ["JWT_SECRET", "GOOGLE_CLIENT_ID", "MONGODB_URI"];

export default async function handler(req, res) {
  const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);
  if (missingEnvironment.length) {
    console.error(`Missing required environment variables: ${missingEnvironment.join(", ")}`);
    return res.status(503).json({ message: "The API is not configured. Check the Vercel environment variables." });
  }

  try {
    await connectToDatabase();
    app(req, res);
  } catch (error) {
    console.error("API database connection failed:", error.message);
    return res.status(503).json({ message: "The API is temporarily unavailable." });
  }
}
