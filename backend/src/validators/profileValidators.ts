import { HttpError } from "../errors/httpError.js";

export type ProfileInput = {
  fullName?: string;
  sex?: "male" | "female" | null;
  age?: number | null;
  activity?: string | null;
  phone?: string | null;
  parentWhatsapp?: string;
  // Hanya profesional: nomor notifikasi WhatsApp; null = berhenti menerima.
  whatsapp?: string | null;
};

export type PasswordChangeInput = {
  currentPassword: string;
  newPassword: string;
};

// Nomor WhatsApp dinormalisasi ke digit berawalan kode negara: "0812-3456-7890" / "+62 812..." -> "6281234567890".
export function parseWhatsappNumber(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") throw new HttpError(400, "VALIDATION_ERROR", `${field} is required`);
  const trimmed = value.trim();
  if (!/^\+?[0-9 ()-]+$/.test(trimmed)) throw new HttpError(400, "VALIDATION_ERROR", `${field} format is invalid`);
  let digits = trimmed.replace(/\D/g, "");
  if (!trimmed.startsWith("+") && digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  if (!/^62[1-9][0-9]{7,12}$/.test(digits)) throw new HttpError(400, "VALIDATION_ERROR", `${field} format is invalid`);
  return digits;
}

export function optionalText(value: unknown, field: string, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") throw new HttpError(400, "VALIDATION_ERROR", `${field} must be text`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new HttpError(400, "VALIDATION_ERROR", `${field} must be at most ${max} characters`);
  return trimmed === "" ? null : trimmed;
}

export function validateProfileInput(body: unknown): ProfileInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  const record = body as Record<string, unknown>;
  const input: ProfileInput = {};

  if (record.fullName !== undefined) {
    const fullName = optionalText(record.fullName, "fullName", 120);
    if (!fullName) throw new HttpError(400, "VALIDATION_ERROR", "fullName is required");
    input.fullName = fullName;
  }

  if (record.sex !== undefined) {
    if (record.sex !== null && record.sex !== "" && record.sex !== "male" && record.sex !== "female") {
      throw new HttpError(400, "VALIDATION_ERROR", "sex must be male or female");
    }
    input.sex = record.sex === "" ? null : (record.sex as "male" | "female" | null);
  }

  if (record.age !== undefined) {
    if (record.age === null || record.age === "") {
      input.age = null;
    } else {
      const parsed = typeof record.age === "number" ? record.age : Number(String(record.age).trim());
      if (!Number.isInteger(parsed) || parsed < 10 || parsed > 18) {
        throw new HttpError(400, "VALIDATION_ERROR", "Aplikasi ini untuk usia 10–18 tahun");
      }
      input.age = parsed;
    }
  }
  const activity = optionalText(record.activity, "activity", 160);
  if (activity !== undefined) input.activity = activity;

  const phone = optionalText(record.phone, "phone", 32);
  if (record.age !== undefined) {
    if (typeof record.age !== "number" || !Number.isInteger(record.age) || record.age < 1 || record.age > 120) {
      throw new HttpError(400, "VALIDATION_ERROR", "age must be an integer between 1 and 120");
    }
    input.age = record.age;
  }
  const activity = optionalText(record.activity, "activity", 255);
  if (activity !== undefined) {
    if (!activity) throw new HttpError(400, "VALIDATION_ERROR", "Aktivitas wajib diisi.");
    input.activity = activity;
  }
  if (phone !== undefined) {
    input.phone = phone === null ? null : parseWhatsappNumber(phone, "phone");
  }
  // Nomor orang tua wajib bagi pasien: boleh diganti, tidak boleh dikosongkan.
  if (record.parentWhatsapp !== undefined) input.parentWhatsapp = parseWhatsappNumber(record.parentWhatsapp, "parentWhatsapp");
  // Nomor profesional boleh dikosongkan (berhenti menerima notifikasi WhatsApp).
  if (record.whatsapp !== undefined) input.whatsapp = record.whatsapp === null || record.whatsapp === "" ? null : parseWhatsappNumber(record.whatsapp, "whatsapp");
  return input;
}

export function validatePasswordChange(body: unknown): PasswordChangeInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  const record = body as Record<string, unknown>;
  if (typeof record.currentPassword !== "string" || record.currentPassword === "") {
    throw new HttpError(400, "VALIDATION_ERROR", "currentPassword is required");
  }
  if (typeof record.newPassword !== "string" || record.newPassword.length < 12 || record.newPassword.length > 256) {
    throw new HttpError(400, "VALIDATION_ERROR", "Password must be at least 12 characters");
  }
  if (record.newPassword === record.currentPassword) {
    throw new HttpError(400, "VALIDATION_ERROR", "New password must differ from the current password");
  }
  return { currentPassword: record.currentPassword, newPassword: record.newPassword };
}
