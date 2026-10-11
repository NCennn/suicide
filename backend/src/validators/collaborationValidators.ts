import { HttpError } from "../errors/httpError.js";

export function requireId(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 80) {
    throw new HttpError(400, "INVALID_INPUT", `${field} is required`);
  }
  return value;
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
