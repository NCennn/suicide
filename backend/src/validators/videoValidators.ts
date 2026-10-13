import { HttpError } from "../errors/httpError.js";
import type { TranscriptEngine } from "../models/videoSession.js";

const MAX_TRANSCRIPT_LENGTH = 100_000;

export type RecordedVideoInput = {
  mimeType: string;
  durationMs: number;
  byteSize: number;
  transcript: string | null;
  transcriptEngine: TranscriptEngine | null;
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
    byteSize <= 0 ||
    (input.transcript != null && (typeof input.transcript !== "string" || input.transcript.length > MAX_TRANSCRIPT_LENGTH)) ||
    (input.transcriptEngine != null && input.transcriptEngine !== "on-device" && input.transcriptEngine !== "cloud")
  ) {
    throw new HttpError(400, "INVALID_VIDEO_METADATA", "Video metadata is invalid");
  }

  return {
    mimeType: input.mimeType,
    durationMs,
    byteSize,
    transcript: typeof input.transcript === "string" && input.transcript.trim() ? input.transcript.trim() : null,
    transcriptEngine: (input.transcriptEngine as TranscriptEngine | undefined) ?? null
  };
}
