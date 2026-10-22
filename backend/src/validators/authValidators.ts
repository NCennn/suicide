import { HttpError } from "../errors/httpError.js";
import { parseWhatsappNumber } from "./profileValidators.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type RegisterInput = {
  email: string;
  password: string;
  fullName: string;
  studentId?: string;
  // Wajib saat daftar mandiri; akun dari Google melengkapinya di profil sebelum mengisi kuesioner.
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

export type StaffInput = RegisterInput & { role: "lecturer" | "psychologist" | "external_psychologist" | "psychiatrist" };

export function validateStaffInput(body: unknown): StaffInput {
  const base = validateAccountInput(body);
  const role = (body as Record<string, unknown>).role;
  if (role !== "lecturer" && role !== "psychologist" && role !== "external_psychologist" && role !== "psychiatrist") {
    throw new HttpError(400, "VALIDATION_ERROR", "role must be lecturer, psychologist, external_psychologist, or psychiatrist");
  }
  return { email: base.email, password: base.password, fullName: base.fullName, role };
}
