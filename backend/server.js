import "dotenv/config";
import app from "./app.js";
import connectToDatabase from "./src/database.js";

const requiredEnvironment = ["JWT_SECRET", "GOOGLE_CLIENT_ID", "MONGODB_URI"];
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);

if (missingEnvironment.length) {
  console.error(`Missing required environment variables: ${missingEnvironment.join(", ")}`);
  process.exit(1);
}

const port = process.env.PORT || 5000;

connectToDatabase()
  .then(() => {
    console.log("MongoDB connected");
    const server = app.listen(port, () => console.log(`Findly API running on port ${port}`));
    server.on("error", (error) => {
      if (error.code === "EADDRINUSE") {
        console.error(`Port ${port} is already in use. Stop the existing Findly API or set PORT in backend/.env.`);
      } else {
        console.error("Server failed to start:", error.message);
      }
      process.exit(1);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
