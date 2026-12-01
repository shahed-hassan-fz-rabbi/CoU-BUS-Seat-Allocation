import crypto from "crypto";
import { env } from "../config/env.js";

const TOKEN_PREFIX = "COUBP1.";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getEncryptionKey() {
  const raw = env.QR_ENC_KEY.trim();
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

/**
 * FR-G6-02 / NFR-3-03:
 * Encrypts minimal non-PII boarding reference { bid, tid, st, dt, v, exp }
 * using AES-256-GCM authenticated encryption.
 */
export function encryptQrToken({ bid, tid, st, dt, v = 1, ttlSeconds = 86400 }) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;

  const payload = JSON.stringify({ bid, tid, st, dt, v, exp });
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const packed = Buffer.concat([iv, authTag, encrypted]).toString("base64url");
  return `${TOKEN_PREFIX}${packed}`;
}

/**
 * Decrypts and authenticates a COUBP1.* QR token.
 * Throws error with .code = 'INVALID_QR' | 'EXPIRED_QR'.
 */
export function decryptQrToken(token) {
  if (typeof token !== "string" || !token.startsWith(TOKEN_PREFIX)) {
    const err = new Error("Invalid QR token format");
    err.code = "INVALID_QR";
    throw err;
  }

  let decoded;
  try {
    const packed = Buffer.from(token.slice(TOKEN_PREFIX.length), "base64url");
    if (packed.length <= IV_LENGTH + AUTH_TAG_LENGTH) {
      throw new Error("Token too short");
    }

    const iv = packed.subarray(0, IV_LENGTH);
    const authTag = packed.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const ciphertext = packed.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    decoded = JSON.parse(plaintext);
  } catch {
    const err = new Error("QR code is invalid or tampered");
    err.code = "INVALID_QR";
    throw err;
  }

  if (!decoded?.bid || !decoded?.tid || !decoded?.st || !decoded?.dt || !decoded?.exp) {
    const err = new Error("QR payload incomplete");
    err.code = "INVALID_QR";
    throw err;
  }

  const now = Math.floor(Date.now() / 1000);
  if (decoded.exp < now) {
    const err = new Error("QR code has expired");
    err.code = "EXPIRED_QR";
    throw err;
  }

  return decoded;
}
