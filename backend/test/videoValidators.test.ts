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
      transcriptEngine: null
    });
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
