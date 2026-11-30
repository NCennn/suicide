import { HttpError } from "../errors/httpError.js";

export type ProfileInput = {
  fullName?: string;
  studentId?: string | null;
  university?: string | null;
  faculty?: string | null;
  studyProgram?: string | null;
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

const phonePattern = /^\+?[0-9][0-9 ()-]{5,19}$/;

// Nomor WhatsApp dinormalisasi ke digit berawalan kode negara: "0812-3456-7890" / "+62 812..." -> "6281234567890".
export function parseWhatsappNumber(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") throw new HttpError(400, "VALIDATION_ERROR", `${field} is required`);
  const trimmed = value.trim();
  if (!/^\+?[0-9 ()-]+$/.test(trimmed)) throw new HttpError(400, "VALIDATION_ERROR", `${field} format is invalid`);
  let digits = trimmed.replace(/\D/g, "");
  if (!trimmed.startsWith("+") && digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  if (!/^[1-9][0-9]{9,14}$/.test(digits)) throw new HttpError(400, "VALIDATION_ERROR", `${field} format is invalid`);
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
  const studentId = optionalText(record.studentId, "studentId", 64);
  if (studentId !== undefined) input.studentId = studentId;
  const university = optionalText(record.university, "university", 160);
  if (university !== undefined) input.university = university;
  // Teks bebas; wajib diisi sebelum tes (diperiksa saat tes dimulai) karena menentukan dekan/kaprodi penerima WhatsApp.
  const faculty = optionalText(record.faculty, "faculty", 160);
  if (faculty !== undefined) input.faculty = faculty;
  const studyProgram = optionalText(record.studyProgram, "studyProgram", 160);
  if (studyProgram !== undefined) input.studyProgram = studyProgram;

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
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
        throw new HttpError(400, "VALIDATION_ERROR", "age must be a valid age between 1 and 120");
      }
      input.age = parsed;
    }
  }
  const activity = optionalText(record.activity, "activity", 160);
  if (activity !== undefined) input.activity = activity;

  const phone = optionalText(record.phone, "phone", 32);
  if (phone !== undefined) {
    if (phone !== null && !phonePattern.test(phone)) throw new HttpError(400, "VALIDATION_ERROR", "phone format is invalid");
    input.phone = phone;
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
