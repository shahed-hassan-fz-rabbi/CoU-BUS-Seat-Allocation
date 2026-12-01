import dns from "dns";
import mongoose from "mongoose";
import { env } from "./env.js";

// Prevent Windows/ISP local DNS ECONNREFUSED on MongoDB Atlas SRV lookups
dns.setServers(["8.8.8.8", "1.1.1.1"]);

export async function connectDB() {
  if (!env.MONGO_URI) {
    throw new Error("MONGO_URI is missing. Please set it in Group6/.env or Group6/server/.env");
  }

  mongoose.set("strictQuery", true);

  await mongoose.connect(env.MONGO_URI, {
    dbName: env.DB_NAME,
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`[DB] Connected to MongoDB Atlas (database: ${env.DB_NAME})`);
}
