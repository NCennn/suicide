import { HttpError } from "../errors/httpError.js";

export type RecordedVideoInput = {
  mimeType: string;
  durationMs: number;
  byteSize: number;
};

export function validateRecordedVideoInput(body: unknown): RecordedVideoInput {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "INVALID_VIDEO_METADATA", "Video metadata is required");
  }

  const input = body as Record<string, unknown>;
  const durationMs = input.durationMs;
  const byteSize = input.byteSize;
  if (
    typeof input.mimeType !== "string" ||
    !input.mimeType.startsWith("video/") ||
    typeof durationMs !== "number" ||
    !Number.isSafeInteger(durationMs) ||
    durationMs <= 0 ||
    typeof byteSize !== "number" ||
    !Number.isSafeInteger(byteSize) ||
    byteSize <= 0
  ) {
    throw new HttpError(400, "INVALID_VIDEO_METADATA", "Video metadata is invalid");
  }

  return {
    mimeType: input.mimeType,
    durationMs,
    byteSize
  };
}
