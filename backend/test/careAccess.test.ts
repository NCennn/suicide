import { beforeEach, describe, expect, it, vi } from "vitest";

const assignmentFindOne = vi.fn();
const reportFindByPk = vi.fn();
const noteCreate = vi.fn();
const noteFindByPk = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { findOne: assignmentFindOne, findAll: vi.fn() },
  FollowUpNote: { create: noteCreate, findByPk: noteFindByPk, findAll: vi.fn().mockResolvedValue([]) },
  PatientProfile: { findOne: vi.fn(), findAll: vi.fn() },
  QuestionnaireReport: { findByPk: reportFindByPk, findAll: vi.fn() },
  User: { findByPk: vi.fn() }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
vi.mock("../src/services/questionnaireService.js", () => ({ listQuestionnaireReportsForPatient: vi.fn().mockResolvedValue([]) }));

const { createFollowUp, getPatientRecord, updateFollowUp } = await import("../src/services/careService.js");
const psychologist = { id: "10", role: "psychologist" };
const input = { status: "periodic_monitoring" as const, note: "Catatan uji" };

beforeEach(() => vi.clearAllMocks());

describe("care access control", () => {
  it("hides a patient record without an active assignment", async () => {
    assignmentFindOne.mockResolvedValue(null);
    await expect(getPatientRecord(psychologist, "1")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
    expect(assignmentFindOne).toHaveBeenCalledWith({ where: { professionalId: "10", patientId: "1", status: "active" } });
  });

  it("refuses follow-up notes on another patient's report", async () => {
    reportFindByPk.mockResolvedValue({ id: 7, userId: 2 });
    assignmentFindOne.mockResolvedValue(null);
    await expect(createFollowUp(psychologist, "7", input)).rejects.toMatchObject({ status: 404 });
    expect(assignmentFindOne).toHaveBeenCalledWith({ where: { professionalId: "10", patientId: "2", status: "active" } });
    expect(noteCreate).not.toHaveBeenCalled();
  });

  it("creates a follow-up note for an assigned patient's report", async () => {
    reportFindByPk.mockResolvedValue({ id: 7, userId: 1 });
    assignmentFindOne.mockResolvedValue({ id: 3 });
    noteCreate.mockResolvedValue({ id: 99, reportId: 7, status: input.status, note: input.note });
    await expect(createFollowUp(psychologist, "7", input)).resolves.toMatchObject({ id: 99, reportId: 7 });
    expect(noteCreate).toHaveBeenCalledWith(expect.objectContaining({ reportId: 7, patientId: 1, authorId: 10 }));
  });

  it("only lets the author edit a follow-up note", async () => {
    noteFindByPk.mockResolvedValue({ id: 99, authorId: 11, patientId: 1 });
    await expect(updateFollowUp(psychologist, "99", input)).rejects.toMatchObject({ status: 404, code: "FOLLOW_UP_NOT_FOUND" });
  });
});
