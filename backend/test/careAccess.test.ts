import { beforeEach, describe, expect, it, vi } from "vitest";

const assignmentFindOne = vi.fn();
const noteCreate = vi.fn();
const noteFindByPk = vi.fn();
const videoFindOne = vi.fn();
const assignmentFindAll = vi.fn();
const flowFindAll = vi.fn();
const userFindOne = vi.fn();
const userFindAll = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { findOne: assignmentFindOne, findAll: assignmentFindAll },
  ConsultationFlow: { findAll: flowFindAll },
  FollowUpNote: { create: noteCreate, findByPk: noteFindByPk, findAll: vi.fn().mockResolvedValue([]) },
  PatientProfile: { findOne: vi.fn(), findAll: vi.fn().mockResolvedValue([]) },
  User: { findByPk: vi.fn(), findOne: userFindOne, findAll: userFindAll },
  VideoSession: { findOne: videoFindOne, findAll: vi.fn().mockResolvedValue([]) }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
const getReportForPatient = vi.fn();
// Laporan tes = laporan video; media tetap memakai videoMediaFile asli.
vi.mock("../src/services/videoService.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/services/videoService.js")>()),
  getVideoSessionForPatient: getReportForPatient,
  listVideoReportsForPatient: vi.fn().mockResolvedValue([])
}));

const { createFollowUp, getPatientRecord, getPatientVideoMedia, getPatientVideoReport, listMyPatients, updateFollowUp } = await import(
  "../src/services/careService.js"
);
const psychologist = { id: "10", role: "psychologist" };
const input = { status: "periodic_monitoring" as const, note: "Catatan uji" };

beforeEach(() => {
  vi.clearAllMocks();
  // Bawaan: pasien 1 sudah dirujuk dosen ke psikolog.
  flowFindAll.mockResolvedValue([{ patientId: 1, status: "with_psychologist", recommendedAt: new Date() }]);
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

  it("hides an assigned patient from a psychologist until a lecturer refers them", async () => {
    assignmentFindOne.mockResolvedValue({ id: 3 });
    flowFindAll.mockResolvedValue([{ patientId: 1, status: "with_lecturer" }]);
    await expect(getPatientRecord(psychologist, "1")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
  });

  it("requires an internal psychologist referral before a psychologist sees the patient", async () => {
    assignmentFindOne.mockResolvedValue({ id: 3 });
    // Bawaan beforeEach: baru dirujuk ke psikolog internal.
    await expect(getPatientRecord({ id: "13", role: "external_psychologist" }, "1")).rejects.toMatchObject({ status: 404 });
  });

  it("requires a psychologist referral before a psychiatrist sees the patient", async () => {
    assignmentFindOne.mockResolvedValue({ id: 3 });
    flowFindAll.mockResolvedValue([{ patientId: 1, status: "with_external_psychologist", recommendedAt: new Date(), externalPsychologistRecommendedAt: new Date() }]);
    await expect(getPatientVideoReport({ id: "11", role: "psychiatrist" }, "1", "7")).rejects.toMatchObject({ status: 404 });
  });

  it("lets a lecturer see an assigned patient before any referral", async () => {
    assignmentFindOne.mockResolvedValue({ id: 3 });
    getReportForPatient.mockResolvedValue({ id: 7 });
    flowFindAll.mockResolvedValue([]);
    await expect(getPatientVideoReport({ id: "12", role: "lecturer" }, "1", "7")).resolves.toEqual({ id: 7 });
  });

  it("lets earlier-stage professionals follow the patient only until the case is closed", async () => {
    assignmentFindOne.mockResolvedValue({ id: 3 });
    getReportForPatient.mockResolvedValue({ id: 7 });
    const lecturer = { id: "12", role: "lecturer" };
    // Dirujuk dosen ke psikolog internal: dosen tetap melihat progresnya.
    await expect(getPatientVideoReport(lecturer, "1", "7")).resolves.toEqual({ id: 7 });

    // Psikolog internal menutup kasus: hanya dia yang masih melihat pasien.
    flowFindAll.mockResolvedValue([{ patientId: 1, status: "completed", completedBy: 10, recommendedAt: new Date() }]);
    await expect(getPatientVideoReport(lecturer, "1", "7")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
    await expect(getPatientVideoReport(psychologist, "1", "7")).resolves.toEqual({ id: 7 });

    // Tes baru membuka kasus baru: dosen kembali melihat pasien.
    flowFindAll.mockResolvedValue([
      { patientId: 1, status: "with_lecturer" },
      { patientId: 1, status: "completed", completedBy: 10, recommendedAt: new Date() }
    ]);
    await expect(getPatientVideoReport(lecturer, "1", "7")).resolves.toEqual({ id: 7 });
  });

  it("leaves unreferred patients out of a psychologist's patient list", async () => {
    assignmentFindAll.mockResolvedValue([
      { id: 3, patientId: 1, createdAt: new Date(), patient: { fullName: "Sudah dirujuk" } },
      { id: 4, patientId: 2, createdAt: new Date(), patient: { fullName: "Masih di dosen" } }
    ]);
    const patients = await listMyPatients(psychologist);
    expect(patients.map((item) => item.patient.fullName)).toEqual(["Sudah dirujuk"]);
  });

  it("marks a patient by the status of their latest consultation flow", async () => {
    assignmentFindAll.mockResolvedValue([
      { id: 3, patientId: 1, createdAt: new Date(), patient: { fullName: "Selesai" } },
      { id: 4, patientId: 2, createdAt: new Date(), patient: { fullName: "Belum tes" } }
    ]);
    // Urutan terbaru dulu, seperti order createdAt DESC di query.
    flowFindAll.mockResolvedValue([
      { patientId: 1, status: "completed", completedBy: 12, depressionStatus: "krisis" },
      { patientId: 1, status: "with_lecturer", depressionStatus: "percobaan_bunuh_diri" }
    ]);
    const patients = await listMyPatients({ id: "12", role: "lecturer" });
    expect(patients.map((item) => item.consultationStatus)).toEqual(["completed", null]);
    expect(patients.map((item) => item.depressionStatus)).toEqual(["krisis", null]);
  });
});

// Keputusan 2026-10-28: admin membaca semua data pasien tanpa penugasan, tanpa aksi tulis.
describe("admin read access", () => {
  const admin = { id: "1", role: "admin" };

  it("reads any patient's full report and recording without an assignment", async () => {
    userFindOne.mockResolvedValue({ id: 2 });
    getReportForPatient.mockResolvedValue({ id: 7 });
    videoFindOne.mockResolvedValue({ id: 5, userId: 2, storageKey: "2/5.webm", mimeType: "video/webm" });
    await expect(getPatientVideoReport(admin, "2", "7")).resolves.toEqual({ id: 7 });
    await expect(getPatientVideoMedia(admin, "5")).resolves.toMatchObject({ mimeType: "video/webm", file: expect.stringMatching(/2[\\/]5\.webm$/) });
    expect(getReportForPatient).toHaveBeenCalledWith("2", "7");
    expect(userFindOne).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "2", role: "patient" } }));
    expect(assignmentFindOne).not.toHaveBeenCalled();
  });

  it("hides users who are not patients", async () => {
    userFindOne.mockResolvedValue(null);
    await expect(getPatientRecord(admin, "3")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
    await expect(getPatientVideoReport(admin, "3", "7")).rejects.toMatchObject({ status: 404, code: "PATIENT_NOT_FOUND" });
    expect(getReportForPatient).not.toHaveBeenCalled();
  });

  it("lists every patient, without assignments", async () => {
    userFindAll.mockResolvedValue([
      { id: "2", fullName: "Rina" },
      { id: "3", fullName: "Budi" }
    ]);
    const patients = await listMyPatients(admin);
    expect(patients.map((item) => [item.patient.fullName, item.assignmentId])).toEqual([
      ["Rina", null],
      ["Budi", null]
    ]);
    expect(userFindAll).toHaveBeenCalledWith(expect.objectContaining({ where: { role: "patient" } }));
    expect(assignmentFindAll).not.toHaveBeenCalled();
  });

  it("cannot write follow-up notes even if a route let the request through", async () => {
    videoFindOne.mockResolvedValue({ id: 7, userId: 2 });
    assignmentFindOne.mockResolvedValue(null);
    await expect(createFollowUp(admin, "7", input)).rejects.toMatchObject({ status: 404 });
    expect(noteCreate).not.toHaveBeenCalled();
  });
});
