import { HttpError } from "../errors/httpError.js";
import { expressionKeys, phq9Version, type ExpressionSummary, type QuestionTimelineEntry, type TranscriptEngine } from "../models/videoSession.js";

const MAX_TRANSCRIPT_LENGTH = 100_000;
const MAX_QUESTIONS = 50;

export type Phq9Input = { version: string; answers: number[] };

export function validatePhq9Input(body: unknown): Phq9Input {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "INVALID_PHQ9", "Isi sembilan jawaban PHQ-9 terlebih dahulu.");
  }
  const { version, answers } = body as Partial<Phq9Input>;
  if (version !== phq9Version || !Array.isArray(answers) || answers.length !== 9) {
    throw new HttpError(400, "INVALID_PHQ9", "Jawaban PHQ-9 harus lengkap dan bernilai 0 sampai 3.");
  }
  for (const value of answers) {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 3) {
      throw new HttpError(400, "INVALID_PHQ9", "Jawaban PHQ-9 harus lengkap dan bernilai 0 sampai 3.");
    }
  }
  return { version, answers: [...answers] };
}

export type BrowserScreeningResult = { modelId: string; probabilities: number[] };

export function validateBrowserScreeningResult(body: unknown): BrowserScreeningResult | undefined {
  if (body == null || (typeof body === "object" && !Array.isArray(body) && Object.keys(body).length === 0)) return undefined;
  const input = body as Partial<BrowserScreeningResult>;
  if (
    typeof input.modelId !== "string" || !/^[a-f0-9]{64}$/.test(input.modelId) ||
    !Array.isArray(input.probabilities) || input.probabilities.length !== 3 ||
    !input.probabilities.every((p) => typeof p === "number" && Number.isFinite(p) && p >= 0 && p <= 1) ||
    Math.abs(input.probabilities.reduce((sum, p) => sum + p, 0) - 1) > 0.0001
  ) {
    throw new HttpError(400, "INVALID_SCREENING_RESULT", "Browser screening result is invalid");
  }
  return { modelId: input.modelId, probabilities: input.probabilities };
}

export type RecordedVideoInput = {
  mimeType: string;
  durationMs: number;
  byteSize: number;
  transcript: string | null;
  transcriptEngine: TranscriptEngine | null;
  questionSetVersion: string | null;
  questionTimeline: QuestionTimelineEntry[] | null;
  expressionSummary: ExpressionSummary | null;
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

function isValidExpressionSummary(value: unknown): value is ExpressionSummary {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([key, count]) => (expressionKeys as readonly string[]).includes(key) && typeof count === "number" && Number.isSafeInteger(count) && count >= 0
  );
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
    (input.questionTimeline != null && !isValidTimeline(input.questionTimeline, durationMs)) ||
    (input.expressionSummary != null && !isValidExpressionSummary(input.expressionSummary))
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
      : null,
    expressionSummary: input.expressionSummary != null ? { ...(input.expressionSummary as ExpressionSummary) } : null
  };
}
