import { HttpError } from "../errors/httpError.js";
import { parseId } from "./ids.js";
import { parseWhatsappNumber } from "./profileValidators.js";

export function requireId(value: unknown, field: string): string {
  return String(parseId(value, field));
}

export function optionalSearch(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length > 80) throw new HttpError(400, "VALIDATION_ERROR", "search is too long");
  return trimmed || undefined;
}

export function validateStartConversation(body: unknown) {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  return { participantId: requireId((body as Record<string, unknown>).participantId, "participantId") };
}

// Dinormalisasi sama dengan nomor yang diisi dosen di Profil (users.whatsapp), jadi "0812…" dan "+62 812…" cocok.
export function validateLecturerPhone(body: unknown) {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  return { phone: parseWhatsappNumber((body as Record<string, unknown>).phone, "phone") };
}

export function validateAssignmentInput(body: unknown) {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_INPUT", "Assignment data is required");
  const input = body as Record<string, unknown>;
  const notes = input.notes;
  if (notes !== undefined && (typeof notes !== "string" || notes.length > 2000)) {
    throw new HttpError(400, "INVALID_INPUT", "Assignment notes are invalid");
  }
  return {
    patientId: requireId(input.patientId, "patientId"),
    professionalId: requireId(input.professionalId, "professionalId"),
    notes: notes as string | undefined
  };
}

export function validateMessageInput(body: unknown) {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_MESSAGE", "Message data is required");
  const input = body as Record<string, unknown>;
  if (typeof input.body !== "string" || input.body.trim().length < 1 || input.body.length > 5000) {
    throw new HttpError(400, "INVALID_MESSAGE", "Message body is invalid");
  }
  if (input.clientMessageId !== undefined && (typeof input.clientMessageId !== "string" || input.clientMessageId.length > 80)) {
    throw new HttpError(400, "INVALID_MESSAGE", "clientMessageId is invalid");
  }
  return { body: input.body.trim(), clientMessageId: input.clientMessageId as string | undefined };
}
