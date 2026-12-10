import { beforeEach, describe, expect, it, vi } from "vitest";

const assignmentFindOne = vi.fn();
const noteCreate = vi.fn();
const noteFindByPk = vi.fn();
const videoFindOne = vi.fn();
const videoFindAll = vi.fn();
const videoUpdate = vi.fn();
const statusChangeCreate = vi.fn();
const assignmentFindAll = vi.fn();
const userFindOne = vi.fn();
const userFindAll = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { findOne: assignmentFindOne, findAll: assignmentFindAll },
  DepressionStatusChange: { create: statusChangeCreate },
  FollowUpNote: { create: noteCreate, findByPk: noteFindByPk, findAll: vi.fn().mockResolvedValue([]) },
  PatientProfile: { findOne: vi.fn(), findAll: vi.fn().mockResolvedValue([]) },
  User: { findByPk: vi.fn(), findOne: userFindOne, findAll: userFindAll },
  VideoSession: { findOne: videoFindOne, findAll: videoFindAll, update: videoUpdate },
  sequelize: { transaction: (callback: (tx: object) => unknown) => callback({}) }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
vi.mock("../src/services/screeningWhatsappService.js", () => ({ enqueueScreeningWhatsapp: vi.fn() }));
const getReportForPatient = vi.fn();
vi.mock("../src/services/videoService.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/services/videoService.js")>()),
  getVideoSessionForPatient: getReportForPatient,
  listVideoReportsForPatient: vi.fn().mockResolvedValue([]),
  listStatusChangesForSessions: vi.fn().mockResolvedValue([])
}));

const { createFollowUp, getPatientRecord, getPatientVideoMedia, getPatientVideoReport, listMyPatients, updateDepressionStatus, updateFollowUp } = await import(
  "../src/services/careService.js"
);
const psychologist = { id: "10", role: "psychologist" };
const nurse = { id: "12", role: "psychiatric_nurse" };
const input = { status: "periodic_monitoring" as const, note: "Catatan uji" };

beforeEach(() => {
  vi.clearAllMocks();
  videoFindAll.mockResolvedValue([]);
});

describe("care access control", () => {
  it("hides a patient record without an active assignment", async () => {
    assignmentFindOne.mockResolvedValue(null);
    await expect(getPatientRecord(psychologist, "1")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
    expect(assignmentFindOne).toHaveBeenCalledWith({ where: { professionalId: "10", patientId: "1", status: "active" } });
  });

  it("refuses follow-up notes on another patient's recording", async () => {
    videoFindOne.mockResolvedValue({ id: 7, userId: 2 });
    assignmentFindOne.mockResolvedValue(null);
    await expect(createFollowUp(psychologist, "7", input)).rejects.toMatchObject({ status: 404 });
    expect(assignmentFindOne).toHaveBeenCalledWith({ where: { professionalId: "10", patientId: "2", status: "active" } });
    expect(noteCreate).not.toHaveBeenCalled();
  });

  it("creates a follow-up note for an assigned patient's recording", async () => {
    videoFindOne.mockResolvedValue({ id: 7, userId: 1 });
    assignmentFindOne.mockResolvedValue({ id: 3 });
    noteCreate.mockResolvedValue({ id: 99, videoSessionId: 7, status: input.status, note: input.note });
    await expect(createFollowUp(psychologist, "7", input)).resolves.toMatchObject({ id: 99, videoSessionId: 7 });
    expect(videoFindOne).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "7", status: "recorded" } }));
    expect(noteCreate).toHaveBeenCalledWith(expect.objectContaining({ videoSessionId: 7, patientId: 1, authorId: 10 }));
  });

  it("only lets the author edit a follow-up note", async () => {
    noteFindByPk.mockResolvedValue({ id: 99, authorId: 11, patientId: 1 });
    await expect(updateFollowUp(psychologist, "99", input)).rejects.toMatchObject({ status: 404, code: "FOLLOW_UP_NOT_FOUND" });
  });

  it("hides another patient's video recording", async () => {
    videoFindOne.mockResolvedValue({ id: 5, userId: 2, storageKey: "2/5.webm", mimeType: "video/webm" });
    assignmentFindOne.mockResolvedValue(null);
    await expect(getPatientVideoMedia(psychologist, "5")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
    expect(assignmentFindOne).toHaveBeenCalledWith({ where: { professionalId: "10", patientId: "2", status: "active" } });
  });

  it("serves an assigned patient's video recording", async () => {
    videoFindOne.mockResolvedValue({ id: 5, userId: 1, storageKey: "1/5.webm", mimeType: "video/webm" });
    assignmentFindOne.mockResolvedValue({ id: 3 });
    await expect(getPatientVideoMedia(psychologist, "5")).resolves.toMatchObject({ mimeType: "video/webm", file: expect.stringMatching(/1[\\/]5\.webm$/) });
  });

  it("hides full reports of an unassigned patient", async () => {
    assignmentFindOne.mockResolvedValue(null);
    await expect(getPatientVideoReport(psychologist, "2", "5")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
    expect(getReportForPatient).not.toHaveBeenCalled();
    expect(videoFindOne).not.toHaveBeenCalled();
  });

  it("scopes a full report lookup to the assigned patient", async () => {
    assignmentFindOne.mockResolvedValue({ id: 3 });
    getReportForPatient.mockResolvedValue({ id: 7 });
    await expect(getPatientVideoReport(psychologist, "1", "7")).resolves.toEqual({ id: 7 });
    expect(getReportForPatient).toHaveBeenCalledWith("1", "7");
  });

  it("lets any assigned professional view their assigned patients without referral gates", async () => {
    assignmentFindOne.mockResolvedValue({ id: 3 });
    getReportForPatient.mockResolvedValue({ id: 7 });
    await expect(getPatientVideoReport(nurse, "1", "7")).resolves.toEqual({ id: 7 });
    await expect(getPatientVideoReport({ id: "13", role: "external_psychologist" }, "1", "7")).resolves.toEqual({ id: 7 });
    await expect(getPatientVideoReport({ id: "11", role: "psychiatrist" }, "1", "7")).resolves.toEqual({ id: 7 });
  });

  it("lists assigned patients with their latest screening depressionStatus", async () => {
    assignmentFindAll.mockResolvedValue([
      { id: 3, patientId: 1, createdAt: new Date(), patient: { fullName: "Sudah tes" } },
      { id: 4, patientId: 2, createdAt: new Date(), patient: { fullName: "Belum tes" } }
    ]);
    videoFindAll.mockResolvedValue([
      { userId: 1, recordedAt: new Date("2026-12-01T00:00:00Z"), depressionStatus: "krisis" }
    ]);
    const patients = await listMyPatients(nurse);
    expect(patients.map((item) => item.patient.fullName)).toEqual(["Sudah tes", "Belum tes"]);
    expect(patients.map((item) => item.depressionStatus)).toEqual(["krisis", null]);
  });

  it("lets psychologists and psychiatrists update depressionStatus on an assigned session", async () => {
    await expect(updateDepressionStatus(nurse, "7", "tidak_krisis", "Alasan")).rejects.toMatchObject({ status: 403 });
    const session = { id: 7, userId: 1, depressionStatus: "krisis", reload: vi.fn() };
    videoFindOne.mockResolvedValue(session);
    assignmentFindOne.mockResolvedValue({ id: 3 });
    videoUpdate.mockResolvedValue([1]);
    statusChangeCreate.mockResolvedValue({ id: 15 });
    await expect(updateDepressionStatus(psychologist, "7", "tidak_krisis", "Kondisi stabil")).resolves.toEqual({ depressionStatus: "tidak_krisis" });
    expect(statusChangeCreate).toHaveBeenCalledWith(
      { videoSessionId: 7, fromStatus: "krisis", toStatus: "tidak_krisis", note: "Kondisi stabil", changedBy: 10 },
      { transaction: {} }
    );
  });
});

describe("admin read access", () => {
  const admin = { id: "1", role: "admin" };

  it("reads any patient's full report and recording without an assignment", async () => {
    userFindOne.mockResolvedValue({ id: 2 });
    getReportForPatient.mockResolvedValue({ id: 7 });
    videoFindOne.mockResolvedValue({ id: 5, userId: 2, storageKey: "2/5.webm", mimeType: "video/webm" });
    await expect(getPatientVideoReport(admin, "2", "7")).resolves.toEqual({ id: 7 });
    await expect(getPatientVideoMedia(admin, "5")).resolves.toMatchObject({ mimeType: "video/webm", file: expect.stringMatching(/2[\\/]5\.webm$/) });
  });

  it("hides users who are not patients", async () => {
    userFindOne.mockResolvedValue(null);
    await expect(getPatientRecord(admin, "3")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
    await expect(getPatientVideoReport(admin, "3", "7")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
  });

  it("cannot write follow-up notes even if a route let the request through", async () => {
    videoFindOne.mockResolvedValue({ id: 7, userId: 2 });
    assignmentFindOne.mockResolvedValue(null);
    await expect(createFollowUp(admin, "7", input)).rejects.toMatchObject({ status: 404 });
    expect(noteCreate).not.toHaveBeenCalled();
  });
});
