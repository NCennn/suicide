import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { Transform, type Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { HttpError } from "../errors/httpError.js";
import { env } from "../config/env.js";
import { Consent, VideoSession } from "../models/index.js";
import { writeAudit } from "./auditService.js";
import type { RecordedVideoInput } from "../validators/videoValidators.js";

// v0.2: persetujuan mencakup transkrip suara (on-device, atau layanan cloud browser bila tidak tersedia).
const videoConsentPolicy = "kalbu-video-consent-v0.2";

export async function grantVideoConsent(userId: string) {
  const consent = await Consent.create({
    userId,
    type: "video",
    policyVersion: videoConsentPolicy,
    status: "granted"
  });
  await writeAudit({ actorUserId: userId, action: "consent.video.granted", targetType: "consent", targetId: consent.id });
  return consent;
}

export async function startVideoSession(userId: string) {
  const consent = await Consent.findOne({
    where: { userId, type: "video", status: "granted" },
    order: [["decidedAt", "DESC"]]
  });
  if (!consent) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Video consent is required");
  }

  const session = await VideoSession.create({ userId, consentPolicyVersion: consent.policyVersion });
  await writeAudit({ actorUserId: userId, action: "video.session.started", targetType: "video_session", targetId: session.id });
  return session;
}

export async function recordVideoSession(userId: string, sessionId: string, input: RecordedVideoInput) {
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recording" } });
  if (!session) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }

  await session.update({ status: "recorded", ...input, recordedAt: new Date() });
  await writeAudit({ actorUserId: userId, action: "video.session.recorded", targetType: "video_session", targetId: session.id });
  return session;
}

export async function storeVideoMedia(userId: string, sessionId: string, mimeType: string, request: Readable, contentLength?: number) {
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recording" } });
  if (!session) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }
  if (!mimeType.startsWith("video/") || contentLength === 0 || (contentLength ?? 0) > env.mediaMaxUploadBytes) {
    throw new HttpError(400, "INVALID_VIDEO_MEDIA", "A non-empty video file is required");
  }

  const storageKey = `${userId}/${sessionId}-${randomUUID()}.video`;
  const root = path.resolve(process.cwd(), env.mediaStoragePath);
  const target = path.join(root, storageKey);
  const temporary = `${target}.uploading`;
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
  let byteSize = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      byteSize += chunk.length;
      if (byteSize > env.mediaMaxUploadBytes) {
        callback(new HttpError(413, "VIDEO_TOO_LARGE", "Video exceeds the upload limit"));
        return;
      }
      callback(null, chunk);
    }
  });
  try {
    await pipeline(request, limiter, createWriteStream(temporary, { flags: "wx", mode: 0o600 }));
    if (byteSize === 0) throw new HttpError(400, "INVALID_VIDEO_MEDIA", "A non-empty video file is required");
    await rename(temporary, target);
    await session.update({ mimeType, byteSize, storageKey });
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }

  await writeAudit({ actorUserId: userId, action: "video.media.stored", targetType: "video_session", targetId: session.id });
  return session;
}

export function listMyVideoSessions(userId: string) {
  return VideoSession.findAll({
    where: { userId },
    attributes: ["id", "status", "mimeType", "durationMs", "byteSize", "startedAt", "recordedAt"],
    order: [["createdAt", "DESC"]]
  });
}
