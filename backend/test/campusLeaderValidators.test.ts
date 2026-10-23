import { describe, expect, it, vi } from "vitest";

vi.mock("../src/models/index.js", () => ({ campusLeaderLevels: ["rector", "dean", "head_of_program"] }));

const { validateCampusLeaderInput } = await import("../src/validators/campusLeaderValidators.js");

describe("campus leader contact input", () => {
  it("normalizes the number and keeps only the scope fields of the level", () => {
    expect(validateCampusLeaderInput({ name: " Rektor ", level: "rector", faculty: "Teknik", studyProgram: "Informatika", whatsapp: "0812-3456-7890" })).toEqual({
      name: "Rektor",
      level: "rector",
      faculty: null,
      studyProgram: null,
      whatsapp: "6281234567890"
    });
    expect(validateCampusLeaderInput({ name: "Dekan", level: "dean", faculty: " Teknik ", studyProgram: "Informatika", whatsapp: "+62 812 3456 7890" })).toEqual({
      name: "Dekan",
      level: "dean",
      faculty: "Teknik",
      studyProgram: null,
      whatsapp: "6281234567890"
    });
  });

  it("requires the faculty for deans and the study program for heads of program", () => {
    expect(() => validateCampusLeaderInput({ name: "Dekan", level: "dean", whatsapp: "081234567890" })).toThrow(/faculty/);
    expect(() => validateCampusLeaderInput({ name: "Kaprodi", level: "head_of_program", faculty: "Teknik", whatsapp: "081234567890" })).toThrow(/studyProgram/);
    expect(() => validateCampusLeaderInput({ name: "X", level: "dosen", whatsapp: "081234567890" })).toThrow(/level/);
    expect(() => validateCampusLeaderInput({ name: "Rektor", level: "rector", whatsapp: "12" })).toThrow(/whatsapp/);
  });
});
