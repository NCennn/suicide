import { describe, expect, it } from "vitest";
import { HttpError } from "../src/errors/httpError.js";
import { parseWhatsappNumber, validatePasswordChange, validateProfileInput } from "../src/validators/profileValidators.js";
import { parseId } from "../src/validators/ids.js";

describe("profile validators", () => {
  it("validates age and activity and rejects clearing required values", () => {
    expect(validateProfileInput({ age: 21, activity: "  Kuliah  " })).toEqual({ age: 21, activity: "Kuliah" });
    for (const age of [null, 0, -1, 121, 20.5, "21", "", true, NaN]) {
      expect(() => validateProfileInput({ age })).toThrow(HttpError);
    }
    expect(() => validateProfileInput({ activity: "a".repeat(256) })).toThrow(HttpError);
    expect(() => validateProfileInput({ activity: 123 })).toThrow(HttpError);
    for (const activity of [null, "", "   "]) {
      expect(() => validateProfileInput({ activity })).toThrow(HttpError);
    }
    expect(validateProfileInput({ fullName: "Dosen" })).toEqual({ fullName: "Dosen" });
  });

  it("trims values and turns empty strings into null", () => {
    expect(validateProfileInput({ fullName: "  Sari  ", university: "", sex: "female", phone: "+62 812-3456-7890" })).toEqual({
      fullName: "Sari",
      university: null,
      sex: "female",
      phone: "6281234567890"
    });
  });

  it.each(["0812-3456-7890", "+62 812-3456-7890", "6281234567890"])("normalizes every phone field from %s", (phone) => {
    expect(validateProfileInput({ phone, whatsapp: phone, parentWhatsapp: phone })).toEqual({ phone: "6281234567890", whatsapp: "6281234567890", parentWhatsapp: "6281234567890" });
  });

  it.each(["+14155552671", "81234567890", "+081234567890", "62081234567890", "0812abc34567890"])("rejects invalid or non-Indonesian number %s", (phone) => {
    expect(() => parseWhatsappNumber(phone, "phone")).toThrow(HttpError);
  });

  it("rejects an empty name, unknown sex, and malformed phone", () => {
    expect(() => validateProfileInput({ fullName: " " })).toThrow(HttpError);
    expect(() => validateProfileInput({ sex: "other" })).toThrow(HttpError);
    expect(() => validateProfileInput({ phone: "call me" })).toThrow(HttpError);
  });

  it("normalizes a professional's WhatsApp number and allows clearing it", () => {
    expect(validateProfileInput({ whatsapp: "0812-3456-7890" })).toEqual({ whatsapp: "6281234567890" });
    expect(validateProfileInput({ whatsapp: "" })).toEqual({ whatsapp: null });
    expect(validateProfileInput({ whatsapp: null })).toEqual({ whatsapp: null });
    expect(() => validateProfileInput({ whatsapp: "call me" })).toThrow(HttpError);
  });

  it("requires a different new password of at least 12 characters", () => {
    expect(() => validatePasswordChange({ currentPassword: "a", newPassword: "short" })).toThrow(HttpError);
    expect(() => validatePasswordChange({ currentPassword: "same-password-1", newPassword: "same-password-1" })).toThrow(HttpError);
    expect(validatePasswordChange({ currentPassword: "old", newPassword: "a-new-long-password" }).newPassword).toBe("a-new-long-password");
  });
});

describe("parseId", () => {
  it("accepts positive integers as numbers or numeric strings", () => {
    expect(parseId(5, "id")).toBe(5);
    expect(parseId("42", "id")).toBe(42);
  });

  it("rejects non-numeric, zero, negative, and fractional values", () => {
    for (const value of ["abc", "1e3", 0, -1, 1.5, "", null, undefined]) {
      expect(() => parseId(value, "id")).toThrow(HttpError);
    }
  });
});
