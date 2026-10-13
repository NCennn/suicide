import { HttpError } from "../errors/httpError.js";
import { followUpStatuses, type FollowUpStatus } from "../models/followUpNote.js";

export type FollowUpInput = { status: FollowUpStatus; note: string };

export function validateFollowUpInput(body: unknown): FollowUpInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  const record = body as Record<string, unknown>;
  if (typeof record.status !== "string" || !followUpStatuses.includes(record.status as FollowUpStatus)) {
    throw new HttpError(400, "VALIDATION_ERROR", "status is invalid");
  }
  if (typeof record.note !== "string" || record.note.trim().length < 1 || record.note.length > 5000) {
    throw new HttpError(400, "VALIDATION_ERROR", "note must be between 1 and 5000 characters");
  }
  return { status: record.status as FollowUpStatus, note: record.note.trim() };
}
