import { describe, expect, it } from "vitest";
import { validateBrowserScreeningResult, validatePhq9Input, validateRecordedVideoInput } from "../src/validators/videoValidators.js";
import { HttpError } from "../src/errors/httpError.js";

describe("browser screening result validator", () => {
  it("allows server fallback and accepts only three finite normalized probabilities", () => {
    expect(validateBrowserScreeningResult(undefined)).toBeUndefined();
    expect(validateBrowserScreeningResult({})).toBeUndefined();
    const valid = { modelId: "a".repeat(64), probabilities: [0.1, 0.8, 0.1] };
    expect(validateBrowserScreeningResult({ ...valid, prediction: "tidak_krisis" })).toEqual(valid);
    for (const probabilities of [[0.1, 0.8], [0.1, 0.1, 0.1], [NaN, 0.5, 0.5], [Infinity, 0, 0], ["0.1", 0.8, 0.1], [-0.1, 1, 0.1], [null, 0.8, 0.2]]) {
      expect(() => validateBrowserScreeningResult({ ...valid, probabilities })).toThrow(HttpError);
    }
    expect(() => validateBrowserScreeningResult({ ...valid, modelId: "wrong" })).toThrow(HttpError);
    expect(() => validateBrowserScreeningResult([])).toThrow(HttpError);
  });
});

describe("PHQ-9 validation", () => {
  it("accepts nine answers including zero and removes client-supplied scores", () => {
    const answers = [0, 1, 2, 3, 0, 1, 2, 3, 0];
    expect(validatePhq9Input({ version: "phq9-id-v1", answers, totalScore: 27, submittedAt: "client" })).toEqual({
      version: "phq9-id-v1", answers
    });
    expect(validatePhq9Input({ version: "phq9-id-v1", answers: Array(9).fill(0) }).answers).toHaveLength(9);
  });

  it("rejects missing answers, wrong versions and values outside the response scale", () => {
    for (const body of [null, [], {}, { version: "old", answers: Array(9).fill(0) }, { version: "phq9-id-v1", answers: Array(8).fill(0) },
      { version: "phq9-id-v1", answers: Array(9) },
      ...[null, "1", -1, 4, 0.5, NaN, Infinity].map((value) => ({ version: "phq9-id-v1", answers: [value, ...Array(8).fill(0)] }))]) {
      expect(() => validatePhq9Input(body)).toThrow(HttpError);
    }
  });
});

describe("video metadata validator", () => {
  it("accepts positive video metadata", () => {
    expect(validateRecordedVideoInput({ mimeType: "video/webm", durationMs: 1200, byteSize: 2048 })).toEqual({
      mimeType: "video/webm",
      durationMs: 1200,
      byteSize: 2048,
      transcript: null,
      transcriptEngine: null,
      questionSetVersion: null,
      questionTimeline: null,
      expressionSummary: null
    });
  });

  it("accepts expression counts and rejects unknown labels or invalid counts", () => {
    const base = { mimeType: "video/webm", durationMs: 1200, byteSize: 2048 };
    expect(validateRecordedVideoInput({ ...base, expressionSummary: { Senang: 3, "Tidak terdeteksi": 0 } }).expressionSummary).toEqual({
      Senang: 3,
      "Tidak terdeteksi": 0
    });
    for (const expressionSummary of [{ Takut: 1 }, { Senang: -1 }, { Senang: 1.5 }, [1, 2], "Senang"]) {
      expect(() => validateRecordedVideoInput({ ...base, expressionSummary })).toThrow(HttpError);
    }
  });

  it("accepts a question timeline together with its version and strips extra fields", () => {
    const base = { mimeType: "video/webm", durationMs: 5000, byteSize: 2048, questionSetVersion: "kalbu-video-questions-v1" };
    expect(
      validateRecordedVideoInput({ ...base, questionTimeline: [{ index: 0, shownAtMs: 0, text: "x" }, { index: 1, shownAtMs: 4000 }] })
    ).toMatchObject({ questionSetVersion: "kalbu-video-questions-v1", questionTimeline: [{ index: 0, shownAtMs: 0 }, { index: 1, shownAtMs: 4000 }] });
  });

  it("rejects inconsistent question timelines", () => {
    const base = { mimeType: "video/webm", durationMs: 5000, byteSize: 2048, questionSetVersion: "v1" };
    const bad = [
      [{ index: 0, shownAtMs: 3000 }, { index: 1, shownAtMs: 1000 }], // waktu mundur
      [{ index: 0, shownAtMs: 0 }, { index: 0, shownAtMs: 1000 }], // index ganda
      [{ index: 0, shownAtMs: 6000 }], // melewati durasi
      [{ index: -1, shownAtMs: 0 }],
      [],
      "0:0"
    ];
    for (const questionTimeline of bad) expect(() => validateRecordedVideoInput({ ...base, questionTimeline })).toThrow(HttpError);
    expect(() => validateRecordedVideoInput({ ...base, questionTimeline: undefined })).toThrow(HttpError);
    expect(() =>
      validateRecordedVideoInput({ mimeType: "video/webm", durationMs: 5000, byteSize: 1, questionTimeline: [{ index: 0, shownAtMs: 0 }] })
    ).toThrow(HttpError);
  });

  it("accepts an optional transcript and its engine", () => {
    const base = { mimeType: "video/webm", durationMs: 1200, byteSize: 2048 };
    expect(validateRecordedVideoInput({ ...base, transcript: "  halo semua ", transcriptEngine: "on-device" })).toMatchObject({
      transcript: "halo semua",
      transcriptEngine: "on-device"
    });
    expect(() => validateRecordedVideoInput({ ...base, transcript: 12 })).toThrow(HttpError);
    expect(() => validateRecordedVideoInput({ ...base, transcript: "a".repeat(100_001) })).toThrow(HttpError);
    expect(() => validateRecordedVideoInput({ ...base, transcriptEngine: "server" })).toThrow(HttpError);
  });

  it("rejects non-video and invalid sizes", () => {
    expect(() => validateRecordedVideoInput({ mimeType: "text/plain", durationMs: 1, byteSize: 1 })).toThrow(HttpError);
    expect(() => validateRecordedVideoInput({ mimeType: "video/webm", durationMs: 0, byteSize: 1 })).toThrow(HttpError);
  });
});
