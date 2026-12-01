import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import authRouter from "./routes/auth.routes.js";
import boardingPassRouter from "./routes/boardingpass.routes.js";
import checkinRouter from "./routes/checkin.routes.js";
import manualRouter from "./routes/manual.routes.js";
import rosterRouter from "./routes/roster.routes.js";
import syncRouter from "./routes/sync.routes.js";

const app = express();

app.use(cors());
app.use(express.json());

// NFR-3-05: Minimal PII-free request logger (never logs bodies, tokens, or personal data)
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${Date.now() - start}ms)`);
  });
  next();
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "CoU Bus Seat Allocation API (Group 6)",
    database: "MongoDB Atlas",
    timestamp: new Date().toISOString(),
  });
});

// Member 1 Core Routes
app.use("/api/auth", authRouter);
app.use("/api/boarding-pass", boardingPassRouter);
app.use("/api/check-in", checkinRouter);

// Dedicated Route Slots for Members 3, 4, 5 (zero merge conflicts)
app.use("/api/check-in/manual", manualRouter);
app.use("/api/check-in/roster", rosterRouter);
app.use("/api/check-in/sync-batch", syncRouter);

connectDB()
  .then(() => {
    app.listen(env.PORT, () => {
      console.log(`=================================================`);
      console.log(` CoU Bus Group 6 Server running on port ${env.PORT}`);
      console.log(` Auth, Boarding Pass & QR Verify APIs active`);
      console.log(`=================================================`);
    });
  })
  .catch((err) => {
    console.error("[BOOT] Database connection failed:", err.message);
    process.exit(1);
  });
