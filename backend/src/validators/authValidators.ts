import { HttpError } from "../errors/httpError.js";
import { parseWhatsappNumber } from "./profileValidators.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type RegisterInput = {
  email: string;
  password: string;
  fullName: string;
  studentId?: string;
  // Wajib saat daftar mandiri; akun dari Google melengkapinya di profil sebelum mengikuti tes.
  parentWhatsapp?: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

function stringField(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new HttpError(400, "VALIDATION_ERROR", `${name} is required`);
  }
  return value.trim();
}

export function validateRegisterInput(body: unknown): RegisterInput {
  const account = validateAccountInput(body);
  return { ...account, parentWhatsapp: parseWhatsappNumber((body as Record<string, unknown>).parentWhatsapp, "parentWhatsapp") };
}

function validateAccountInput(body: unknown): RegisterInput {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  }
  const record = body as Record<string, unknown>;
  const email = stringField(record.email, "email").toLowerCase();
  const password = stringField(record.password, "password");
  const fullName = stringField(record.fullName, "fullName");
  const studentId = typeof record.studentId === "string" && record.studentId.trim() !== "" ? record.studentId.trim() : undefined;

  if (!emailPattern.test(email)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Email format is invalid");
  }
  if (password.length < 12) {
    throw new HttpError(400, "VALIDATION_ERROR", "Password must be at least 12 characters");
  }
  if (fullName.length > 120) {
    throw new HttpError(400, "VALIDATION_ERROR", "Full name is too long");
  }

  return { email, password, fullName, studentId };
}

export function validateLoginInput(body: unknown): LoginInput {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  }
  const record = body as Record<string, unknown>;
  const email = stringField(record.email, "email").toLowerCase();
  const password = stringField(record.password, "password");

  if (!emailPattern.test(email)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Email format is invalid");
  }

  return { email, password };
}

export function validateParentPhone(body: unknown): { phone: string } {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  return { phone: parseWhatsappNumber((body as Record<string, unknown>).phone, "phone") };
}

export function validateParentOtp(body: unknown): { challengeId: string; code: string } {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  const { challengeId, code } = body as Record<string, unknown>;
  if (typeof challengeId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(challengeId) || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Kode harus 6 digit dan permintaan login harus valid.");
  }
  return { challengeId, code };
}

export type StaffInput = RegisterInput & {
  role: "lecturer" | "psychologist" | "external_psychologist" | "psychiatrist" | "psychiatric_nurse" | "parent";
  whatsapp?: string | null;
};

export function validateStaffInput(body: unknown): StaffInput {
  const base = validateAccountInput(body);
  const record = body as Record<string, unknown>;
  const role = record.role;
  if (
    role !== "lecturer" &&
    role !== "psychologist" &&
    role !== "external_psychologist" &&
    role !== "psychiatrist" &&
    role !== "psychiatric_nurse" &&
    role !== "parent"
  ) {
    throw new HttpError(400, "VALIDATION_ERROR", "role must be lecturer, psychologist, external_psychologist, psychiatrist, psychiatric_nurse, or parent");
  }
  const whatsapp =
    typeof record.whatsapp === "string" && record.whatsapp.trim() !== ""
      ? parseWhatsappNumber(record.whatsapp, "whatsapp")
      : null;
  return { email: base.email, password: base.password, fullName: base.fullName, role, whatsapp };
}

export function validateForgotPasswordInput(body: unknown): { email: string } {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  }
  const email = stringField((body as Record<string, unknown>).email, "email").toLowerCase();
  if (!emailPattern.test(email)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Email format is invalid");
  }
  return { email };
}

export function validateResetPasswordInput(body: unknown): { email: string; code: string; newPassword: string } {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  }
  const record = body as Record<string, unknown>;
  const email = stringField(record.email, "email").toLowerCase();
  const code = stringField(record.code, "code");
  const newPassword = stringField(record.newPassword, "newPassword");
  if (!emailPattern.test(email)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Email format is invalid");
  }
  if (!/^\d{6}$/.test(code)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Verification code must be 6 digits");
  }
  if (newPassword.length < 12) {
    throw new HttpError(400, "VALIDATION_ERROR", "Password must be at least 12 characters");
  }
  return { email, code, newPassword };
}
