import { createWriteStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { Transform, type Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";

// Storage privat di luar direktori publik; storageKey tidak pernah dikirim ke klien.
export function privateMediaPath(storageKey: string) {
  return path.join(path.resolve(process.cwd(), env.mediaStoragePath), storageKey);
}

// Menolak unggahan bila total ukuran (termasuk yang sudah tersimpan di counter) melewati batas.
export function uploadLimiter(counter: { bytes: number }) {
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      counter.bytes += chunk.length;
      if (counter.bytes > env.mediaMaxUploadBytes) {
        callback(new HttpError(413, "MEDIA_TOO_LARGE", "File exceeds the upload limit"));
        return;
      }
      callback(null, chunk);
    }
  });
}

// Ditulis ke berkas sementara lalu di-rename, sehingga berkas setengah jadi tidak pernah terbaca; mengembalikan ukuran berkas.
export async function writePrivateMedia(request: Readable, storageKey: string) {
  const target = privateMediaPath(storageKey);
  const temporary = `${target}.uploading`;
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
  const stored = { bytes: 0 };
  try {
    await pipeline(request, uploadLimiter(stored), createWriteStream(temporary, { flags: "wx", mode: 0o600 }));
    if (stored.bytes === 0) throw new HttpError(400, "INVALID_MEDIA", "A non-empty file is required");
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
  return stored.bytes;
}
