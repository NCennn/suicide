import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/errors/httpError.js";

const findOne = vi.fn();
const findAll = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Consent: {},
  ConsultationFlow: { findAll: vi.fn().mockResolvedValue([]) },
  PatientProfile: {},
  QuestionnaireAnswer: {},
  QuestionnaireQuestion: { findAll: vi.fn().mockResolvedValue([]) },
  QuestionnaireReport: { findOne, findAll },
  QuestionnaireSession: {},
  QuestionnaireVersion: {},
  sequelize: {}
}));

vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { getMyQuestionnaireReport, latestResultsByPatient } = await import("../src/services/questionnaireService.js");

describe("questionnaire report ownership", () => {
  it("queries reports with the authenticated user id", async () => {
    findOne.mockResolvedValue({ id: "report-1", versionId: "v1", scores: {} });

    await getMyQuestionnaireReport("patient-a", "report-1");

    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "report-1", userId: "patient-a" } })
    );
  });

  it("hides reports owned by another patient", async () => {
    findOne.mockResolvedValue(null);

    await expect(getMyQuestionnaireReport("patient-a", "report-2")).rejects.toMatchObject(
      new HttpError(404, "REPORT_NOT_FOUND", "Questionnaire report not found")
    );
  });
});

describe("latest results for the patient list", () => {
  it("takes each patient's newest report from one query", async () => {
    // Terbaru dulu, seperti order createdAt DESC di kueri.
    findAll.mockResolvedValue([
      { id: "r3", userId: 2, versionId: "v1", scores: { depression: 14 } },
      { id: "r2", userId: 3, versionId: "v1", scores: { depression: 4 } },
      { id: "r1", userId: 2, versionId: "v1", scores: { depression: 6 } }
    ]);

    const latest = await latestResultsByPatient(["2", "3"]);

    expect([...latest].map(([userId, results]) => [userId, results[0].score])).toEqual([
      ["2", 14],
      ["3", 4]
    ]);
    expect(findAll).toHaveBeenCalledTimes(1);
  });
});
