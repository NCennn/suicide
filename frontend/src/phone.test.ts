import { describe, expect, it } from "vitest";
import { normalizeIndonesianPhone } from "./phone";

describe("Indonesian phone normalization", () => {
  it.each([
    ["081234567890", "6281234567890"],
    [" 0812-3456-7890 ", "6281234567890"],
    ["+62 812-3456-7890", "6281234567890"],
    ["62 (812) 3456-7890", "6281234567890"],
    ["6281234567890", "6281234567890"],
    ["021-123-4567", "62211234567"],
    ["6212345678", "6212345678"],
    ["+62 1234567890123", "621234567890123"]
  ])("normalizes %s to %s and is idempotent", (input, expected) => {
    expect(normalizeIndonesianPhone(input)).toBe(expected);
    expect(normalizeIndonesianPhone(expected)).toBe(expected);
  });

  it.each([
    "", "   ", "08", "+62", "08123456", "621234567", "6212345678901234",
    "+081234567890", "+1 812-345-6789", "81234567890", "6208123456789",
    "006281234567890", "call 081234567890", "0812abc34567890", "081234567890 ext 1",
    "0812+34567890", "++6281234567890", "0812/3456/7890", "0812.3456.7890", "  invalid  ",
    null, undefined
  ])("preserves invalid or empty input %s for validation", (input) => {
    expect(normalizeIndonesianPhone(input)).toBe(input);
  });
});
