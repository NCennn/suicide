import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { env } from "../config/env.js";

const algorithm = "aes-256-gcm";
const versionPrefix = "v1";
const ivBytes = 12;
const authTagBytes = 16;

function deriveVaultKey(): Buffer {
  return createHmac("sha256", env.passwordVaultKey ?? env.jwtSecret)
    .update("kalbu:admin-password-vault:v1")
    .digest();
}

/**
 * Mengenkripsi password dengan AES-256-GCM agar admin dapat melihat password pengguna non-admin.
 */
export function encryptPassword(plaintext: string): string {
  const iv = randomBytes(ivBytes);
  const cipher = createCipheriv(algorithm, deriveVaultKey(), iv, { authTagLength: authTagBytes });
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${versionPrefix}:${iv.toString("base64url")}:${tag.toString("base64url")}:${ciphertext.toString("base64url")}`;
}

/**
 * Mendekripsi salinan password terenkripsi; mengembalikan null jika kosong, rusak, atau gagal verifikasi tag.
 */
export function decryptPassword(encoded: string | null | undefined): string | null {
  if (!encoded || typeof encoded !== "string") return null;
  const parts = encoded.split(":");
  if (parts.length !== 4 || parts[0] !== versionPrefix) return null;

  try {
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const ciphertext = Buffer.from(parts[3], "base64url");
    if (iv.length !== ivBytes || tag.length !== authTagBytes) return null;

    const decipher = createDecipheriv(algorithm, deriveVaultKey(), iv, { authTagLength: authTagBytes });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
