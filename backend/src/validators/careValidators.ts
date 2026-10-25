import { HttpError } from "../errors/httpError.js";
import { depressionStatuses, type DepressionStatus } from "../models/consultationFlow.js";
import { followUpStatuses, type FollowUpStatus } from "../models/followUpNote.js";

export type FollowUpInput = { status: FollowUpStatus; note: string };

function validateNote(note: unknown): string {
  if (typeof note !== "string" || note.trim().length < 1 || note.length > 5000) {
    throw new HttpError(400, "VALIDATION_ERROR", "note must be between 1 and 5000 characters");
  }
  return note.trim();
}

export function validateFollowUpInput(body: unknown): FollowUpInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  const record = body as Record<string, unknown>;
  if (typeof record.status !== "string" || !followUpStatuses.includes(record.status as FollowUpStatus)) {
    throw new HttpError(400, "VALIDATION_ERROR", "status is invalid");
  }
  return { status: record.status as FollowUpStatus, note: validateNote(record.note) };
}

// Catatan wajib saat profesional merujuk ke tahap berikutnya atau menyelesaikan alur konsultasi.
export function validateConsultationNote(body: unknown): string {
  return validateNote((body as Record<string, unknown> | null)?.note);
}

// Alasan perubahan wajib; dicantumkan di laporan peninjauan (Docs/06 keputusan P).
export function validateDepressionStatusInput(body: unknown): { status: DepressionStatus; note: string } {
  const record = body as Record<string, unknown> | null;
  const status = record?.depressionStatus;
  if (typeof status !== "string" || !depressionStatuses.includes(status as DepressionStatus)) {
    throw new HttpError(400, "VALIDATION_ERROR", "depressionStatus is invalid");
  }
  return { status: status as DepressionStatus, note: validateNote(record?.note) };
}
