import { describe, expect, it } from "vitest";
import { validateLoginInput, validateRegisterInput, validateStaffInput } from "../src/validators/authValidators.js";
import { HttpError } from "../src/errors/httpError.js";

describe("auth validators", () => {
  it("normalizes valid register input and ignores role injection", () => {
    const input = validateRegisterInput({
      email: " Patient@Kalbu.Test ",
      password: "ChangeMe123!",
      fullName: " Pasien Demo ",
      parentWhatsapp: "0812-3456-7890",
      role: "admin"
    });

    expect(input).toEqual({
      email: "patient@kalbu.test",
      password: "ChangeMe123!",
      fullName: "Pasien Demo",
      parentWhatsapp: "6281234567890"
    });
  });

  it("requires a valid parent WhatsApp number to register", () => {
    const base = { email: "a@kalbu.test", password: "ChangeMe123!", fullName: "A" };
    expect(() => validateRegisterInput(base)).toThrow("parentWhatsapp is required");
    expect(() => validateRegisterInput({ ...base, parentWhatsapp: "12ab" })).toThrow("parentWhatsapp format is invalid");
    expect(() => validateRegisterInput({ ...base, parentWhatsapp: "0812" })).toThrow("parentWhatsapp format is invalid");
    expect(validateRegisterInput({ ...base, parentWhatsapp: "+62 812 3456 7890" }).parentWhatsapp).toBe("6281234567890");
  });

  it("rejects weak passwords", () => {
    expect(() => validateRegisterInput({ email: "a@b.test", password: "short", fullName: "A" })).toThrow(HttpError);
  });

  it("validates login email format", () => {
    expect(() => validateLoginInput({ email: "bad", password: "ChangeMe123!" })).toThrow(HttpError);
  });
});

describe("validateStaffInput", () => {
  const base = { email: "perawat@lenntera.test", password: "a-long-password-1", fullName: "Perawat Baru" };

  it("accepts clinical professional and parent accounts, and rejects removed/non-staff roles", () => {
    expect(validateStaffInput({ ...base, role: "psychiatric_nurse" }).role).toBe("psychiatric_nurse");
    expect(validateStaffInput({ ...base, role: "psychologist" }).role).toBe("psychologist");
    expect(validateStaffInput({ ...base, role: "psychiatrist" }).role).toBe("psychiatrist");
    expect(validateStaffInput({ ...base, role: "parent" }).role).toBe("parent");
    expect(() => validateStaffInput({ ...base, role: "external_psychologist" })).toThrow(HttpError);
    expect(() => validateStaffInput({ ...base, role: "lecturer" })).toThrow(HttpError);
  });

  it("refuses to create patient or admin accounts", () => {
    expect(() => validateStaffInput({ ...base, role: "admin" })).toThrow(HttpError);
    expect(() => validateStaffInput({ ...base, role: "adolescent" })).toThrow(HttpError);
    expect(() => validateStaffInput({ ...base, role: "adolescent_cancer" })).toThrow(HttpError);
    expect(() => validateStaffInput({ ...base, role: "patient" })).toThrow(HttpError);
    expect(() => validateStaffInput({ ...base })).toThrow(HttpError);
  });
});
