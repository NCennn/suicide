import { describe, expect, it } from "vitest";
import { validateRecordedVideoInput } from "../src/validators/videoValidators.js";
import { HttpError } from "../src/errors/httpError.js";

describe("video metadata validator", () => {
  it("accepts positive video metadata", () => {
    expect(validateRecordedVideoInput({ mimeType: "video/webm", durationMs: 1200, byteSize: 2048 })).toEqual({
      mimeType: "video/webm",
      durationMs: 1200,
      byteSize: 2048
    });
  });

  it("rejects non-video and invalid sizes", () => {
    expect(() => validateRecordedVideoInput({ mimeType: "text/plain", durationMs: 1, byteSize: 1 })).toThrow(HttpError);
    expect(() => validateRecordedVideoInput({ mimeType: "video/webm", durationMs: 0, byteSize: 1 })).toThrow(HttpError);
  });
});
