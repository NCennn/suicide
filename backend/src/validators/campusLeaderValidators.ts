import { HttpError } from "../errors/httpError.js";
import { campusLeaderLevels, type CampusLeaderLevel } from "../models/index.js";
import { optionalText, parseWhatsappNumber } from "./profileValidators.js";

export type CampusLeaderInput = { name: string; level: CampusLeaderLevel; faculty: string | null; studyProgram: string | null; whatsapp: string };

// Rektorat menerima semua mahasiswa; dekan wajib fakultas; kaprodi wajib fakultas dan prodi (teks bebas, sama dengan profil mahasiswa).
export function validateCampusLeaderInput(body: unknown): CampusLeaderInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  const record = body as Record<string, unknown>;
  const name = optionalText(record.name, "name", 120);
  if (!name) throw new HttpError(400, "VALIDATION_ERROR", "name is required");
  const level = record.level as CampusLeaderLevel;
  if (!campusLeaderLevels.includes(level)) throw new HttpError(400, "VALIDATION_ERROR", "level is invalid");
  const faculty = level === "rector" ? null : optionalText(record.faculty, "faculty", 160) ?? null;
  const studyProgram = level === "head_of_program" ? optionalText(record.studyProgram, "studyProgram", 160) ?? null : null;
  if (level !== "rector" && !faculty) throw new HttpError(400, "VALIDATION_ERROR", "faculty is required for deans and heads of program");
  if (level === "head_of_program" && !studyProgram) throw new HttpError(400, "VALIDATION_ERROR", "studyProgram is required for heads of program");
  return { name, level, faculty, studyProgram, whatsapp: parseWhatsappNumber(record.whatsapp, "whatsapp") };
}
