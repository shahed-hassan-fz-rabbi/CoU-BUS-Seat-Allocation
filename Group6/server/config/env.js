import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Group6/server/.env first if present, then fallback to Group6/.env
const serverEnvPath = path.resolve(__dirname, "../.env");
const groupEnvPath = path.resolve(__dirname, "../../.env");

if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
}
if (fs.existsSync(groupEnvPath)) {
  dotenv.config({ path: groupEnvPath });
}

export const env = {
  PORT: process.env.PORT || 5000,
  MONGO_URI: process.env.MONGO_URI || "",
  DB_NAME: process.env.DB_NAME || "cou_bus_g6",
  JWT_SECRET: process.env.JWT_SECRET || "cou_bus_g6_dev_jwt_secret",
  QR_ENC_KEY: process.env.QR_ENC_KEY || "cou_bus_g6_dev_qr_enc_key_2026",
};
