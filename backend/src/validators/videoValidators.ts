import { HttpError } from "../errors/httpError.js";
import type { QuestionTimelineEntry, TranscriptEngine } from "../models/videoSession.js";

const MAX_TRANSCRIPT_LENGTH = 100_000;
const MAX_QUESTIONS = 50;

export type RecordedVideoInput = {
  mimeType: string;
  durationMs: number;
  byteSize: number;
  transcript: string | null;
  transcriptEngine: TranscriptEngine | null;
  questionSetVersion: string | null;
  questionTimeline: QuestionTimelineEntry[] | null;
};

// Urutan tampil pertanyaan: index unik, waktu tidak mundur dan tidak melewati durasi rekaman.
function isValidTimeline(value: unknown, durationMs: number): value is QuestionTimelineEntry[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_QUESTIONS) return false;
  const seen = new Set<number>();
  let previous = 0;
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return false;
    const { index, shownAtMs } = entry as Record<string, unknown>;
    if (typeof index !== "number" || !Number.isSafeInteger(index) || index < 0 || index >= MAX_QUESTIONS || seen.has(index)) return false;
    if (typeof shownAtMs !== "number" || !Number.isSafeInteger(shownAtMs) || shownAtMs < previous || shownAtMs > durationMs) return false;
    seen.add(index);
    previous = shownAtMs;
  }
  return true;
}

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
    (input.transcriptEngine != null && input.transcriptEngine !== "on-device" && input.transcriptEngine !== "cloud") ||
    // Versi daftar pertanyaan dan timeline selalu dikirim bersamaan.
    (input.questionSetVersion == null) !== (input.questionTimeline == null) ||
    (input.questionSetVersion != null &&
      (typeof input.questionSetVersion !== "string" || !input.questionSetVersion.trim() || input.questionSetVersion.length > 40)) ||
    (input.questionTimeline != null && !isValidTimeline(input.questionTimeline, durationMs))
  ) {
    throw new HttpError(400, "INVALID_VIDEO_METADATA", "Video metadata is invalid");
  }

  return {
    mimeType: input.mimeType,
    durationMs,
    byteSize,
    transcript: typeof input.transcript === "string" && input.transcript.trim() ? input.transcript.trim() : null,
    transcriptEngine: (input.transcriptEngine as TranscriptEngine | undefined) ?? null,
    questionSetVersion: typeof input.questionSetVersion === "string" ? input.questionSetVersion : null,
    questionTimeline: Array.isArray(input.questionTimeline)
      ? (input.questionTimeline as QuestionTimelineEntry[]).map(({ index, shownAtMs }) => ({ index, shownAtMs }))
      : null
  };
}
