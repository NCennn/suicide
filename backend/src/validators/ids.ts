import { HttpError } from "../errors/httpError.js";

// ID database bertipe INT UNSIGNED; klien boleh mengirim angka atau string angka.
export function parseId(value: unknown, field: string): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" && /^\d{1,10}$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 4294967295) {
    throw new HttpError(400, "VALIDATION_ERROR", `${field} is invalid`);
  }
  return parsed;
}
