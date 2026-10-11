import { describe, expect, it } from "vitest";
import { validateLoginInput, validateRegisterInput } from "../src/validators/authValidators.js";
import { HttpError } from "../src/errors/httpError.js";

describe("auth validators", () => {
  it("normalizes valid register input and ignores role injection", () => {
    const input = validateRegisterInput({
      email: " Patient@Kalbu.Test ",
      password: "ChangeMe123!",
      fullName: " Pasien Demo ",
      role: "admin"
    });

    expect(input).toEqual({
      email: "patient@kalbu.test",
      password: "ChangeMe123!",
      fullName: "Pasien Demo",
      studentId: undefined
    });
  });

  it("rejects weak passwords", () => {
    expect(() => validateRegisterInput({ email: "a@b.test", password: "short", fullName: "A" })).toThrow(HttpError);
  });

  it("validates login email format", () => {
    expect(() => validateLoginInput({ email: "bad", password: "ChangeMe123!" })).toThrow(HttpError);
  });
});
