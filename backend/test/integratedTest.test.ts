import { beforeEach, describe, expect, it, vi } from "vitest";

const consentFindOne = vi.fn();
const videoFindOne = vi.fn();
const sessionFindOne = vi.fn();
const sessionFindOrCreate = vi.fn();
const versionFindOne = vi.fn();
const versionFindByPk = vi.fn();
const questionFindAll = vi.fn();
const answerBulkCreate = vi.fn();
const reportCreate = vi.fn();
const createFlow = vi.fn();
const requireNoActiveConsultation = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Consent: { findOne: consentFindOne },
  QuestionnaireAnswer: { bulkCreate: answerBulkCreate },
  QuestionnaireQuestion: { findAll: questionFindAll },
  QuestionnaireReport: { create: reportCreate },
  QuestionnaireSession: { findOne: sessionFindOne, findOrCreate: sessionFindOrCreate },
  QuestionnaireVersion: { findOne: versionFindOne, findByPk: versionFindByPk },
  VideoSession: { findOne: videoFindOne },
  sequelize: { transaction: (callback: (transaction: object) => unknown) => callback({}) }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
vi.mock("../src/services/consultationFlowService.js", () => ({ createFlow, listFlowsBySource: vi.fn(), presentConsultation: vi.fn(), requireNoActiveConsultation }));

const { startQuestionnaireSession, submitQuestionnaireSession, testTimeLimitMs } = await import("../src/services/questionnaireService.js");
const { HttpError } = await import("../src/errors/httpError.js");

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000);
// Konfigurasi uji (bukan ambang klinis): skor depresi 10 = Ringan.
const scoringConfig = {
  multiplier: 2,
  subscales: [{ key: "depression", label: "Depresi" }],
  categories: { depression: [{ label: "Normal", min: 0, max: 9 }, { label: "Ringan", min: 10, max: 13 }, { label: "Sedang", min: 14, max: null }] }
};
const questions = [1, 2, 3, 4, 5].map((id) => ({ id, itemNumber: id, subscale: "depression", minScore: 0, maxScore: 3 }));

beforeEach(() => {
  vi.clearAllMocks();
  consentFindOne.mockResolvedValue({ policyVersion: "kalbu-questionnaire-consent-v0.1" });
  versionFindOne.mockResolvedValue({ id: "1" });
  versionFindByPk.mockResolvedValue({ id: "1", scoringVersion: "test", scoringConfig });
  questionFindAll.mockResolvedValue(questions);
  reportCreate.mockResolvedValue({ id: "70" });
  createFlow.mockResolvedValue({ id: 9 });
});

describe("questionnaire = stage 2 of the integrated test", () => {
  it("starts only after the patient's own recorded video, within 60 minutes", async () => {
    videoFindOne.mockResolvedValue(null);
    await expect(startQuestionnaireSession("1", "7")).rejects.toMatchObject({ status: 409, code: "TEST_SESSION_EXPIRED" });
    expect(videoFindOne).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "7", userId: "1", status: "recorded" } }));

    videoFindOne.mockResolvedValue({ id: "7", startedAt: minutesAgo(61) });
    await expect(startQuestionnaireSession("1", "7")).rejects.toMatchObject({ code: "TEST_SESSION_EXPIRED" });
    expect(sessionFindOrCreate).not.toHaveBeenCalled();

    videoFindOne.mockResolvedValue({ id: "7", startedAt: minutesAgo(10) });
    sessionFindOrCreate.mockResolvedValue([{ id: "40", status: "in_progress" }, true]);
    await expect(startQuestionnaireSession("1", "7")).resolves.toMatchObject({ id: "40" });
    expect(sessionFindOrCreate).toHaveBeenCalledWith({ where: { userId: "1", videoSessionId: "7" }, defaults: { userId: "1", versionId: "1", videoSessionId: "7" } });
  });

  it("does not reopen a completed stage", async () => {
    videoFindOne.mockResolvedValue({ id: "7", startedAt: minutesAgo(10) });
    sessionFindOrCreate.mockResolvedValue([{ id: "40", status: "completed" }, false]);
    await expect(startQuestionnaireSession("1", "7")).rejects.toMatchObject({ status: 409, code: "SESSION_ALREADY_COMPLETED" });
  });

  it("rejects a late submit or a legacy session without a video, and saves nothing", async () => {
    const update = vi.fn();
    sessionFindOne.mockResolvedValue({ id: "40", versionId: "1", videoSessionId: "7", status: "in_progress", update });
    videoFindOne.mockResolvedValue({ id: "7", startedAt: new Date(Date.now() - testTimeLimitMs - 1000) });
    await expect(submitQuestionnaireSession("1", "40", [])).rejects.toMatchObject({ code: "TEST_SESSION_EXPIRED" });
    sessionFindOne.mockResolvedValue({ id: "41", versionId: "1", videoSessionId: null, status: "in_progress", update });
    await expect(submitQuestionnaireSession("1", "41", [])).rejects.toMatchObject({ code: "TEST_SESSION_EXPIRED" });
    expect(answerBulkCreate).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  // Mis. tes kedua di tab lain: tes yang dikirim lebih dulu sudah membuka alur konsultasi.
  it("rejects a test submitted while another test's consultation is open, and saves nothing", async () => {
    const update = vi.fn();
    sessionFindOne.mockResolvedValue({ id: "40", versionId: "1", videoSessionId: "7", status: "in_progress", update });
    videoFindOne.mockResolvedValue({ id: "7", startedAt: minutesAgo(20) });
    requireNoActiveConsultation.mockRejectedValueOnce(new HttpError(409, "CONSULTATION_IN_PROGRESS", "open consultation"));
    await expect(submitQuestionnaireSession("1", "40", [])).rejects.toMatchObject({ status: 409, code: "CONSULTATION_IN_PROGRESS" });
    expect(requireNoActiveConsultation).toHaveBeenCalledWith("1", {});
    expect(answerBulkCreate).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(reportCreate).not.toHaveBeenCalled();
    expect(createFlow).not.toHaveBeenCalled();
  });

  // Tanpa penugasan otomatis: dosen dipilih pasien lewat nomor HP dosen setelah tes (collaborationService tidak dipanggil di sini).
  it("creates one flow for both reports with the DASS-21 status and returns the report", async () => {
    sessionFindOne.mockResolvedValue({ id: "40", versionId: "1", videoSessionId: "7", status: "in_progress", update: vi.fn() });
    videoFindOne.mockResolvedValue({ id: "7", startedAt: minutesAgo(20) });
    await expect(submitQuestionnaireSession("1", "40", questions.map((question) => ({ questionId: question.id, value: 1 })))).resolves.toMatchObject({ id: "70" });
    expect(createFlow).toHaveBeenCalledWith({ reportId: 70, videoSessionId: 7 }, 1, expect.objectContaining({ status: "ringan", track: "lecturer_only" }), {});
  });
});
