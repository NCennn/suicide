import { describe, expect, it } from "vitest";
import { validateRecordedVideoInput } from "../src/validators/videoValidators.js";
import { HttpError } from "../src/errors/httpError.js";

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
