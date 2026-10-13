import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/errors/httpError.js";

const findOne = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Consent: {},
  ConsultationFlow: { findAll: vi.fn().mockResolvedValue([]) },
  PatientProfile: {},
  QuestionnaireAnswer: {},
  QuestionnaireQuestion: { findAll: vi.fn().mockResolvedValue([]) },
  QuestionnaireReport: { findOne },
  QuestionnaireSession: {},
  QuestionnaireVersion: {},
  sequelize: {}
}));

vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { getMyQuestionnaireReport } = await import("../src/services/questionnaireService.js");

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
