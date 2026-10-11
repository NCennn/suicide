import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import {
  Consent,
  QuestionnaireAnswer,
  QuestionnaireQuestion,
  QuestionnaireReport,
  QuestionnaireSession,
  QuestionnaireVersion,
  sequelize
} from "../models/index.js";
import { writeAudit } from "./auditService.js";
import { scoreBySubscale, type ScoreAnswer } from "./questionnaireScoringService.js";

const questionnaireConsentPolicy = "kalbu-questionnaire-consent-v0.1";
const screeningDisclaimer = "Hasil kuesioner adalah skrining awal, bukan diagnosis klinis. Hubungi tenaga profesional jika membutuhkan bantuan.";

function scoringMultiplier(version: QuestionnaireVersion): number {
  const value = version.scoringConfig.multiplier;
  return typeof value === "number" ? value : 1;
}

export async function grantQuestionnaireConsent(userId: string) {
  const consent = await Consent.create({
    userId,
    type: "questionnaire",
    policyVersion: questionnaireConsentPolicy,
    status: "granted"
  });
  await writeAudit({ actorUserId: userId, action: "consent.questionnaire.granted", targetType: "consent", targetId: consent.id });
  return consent;
}

export async function getActiveQuestionnaire() {
  const version = await QuestionnaireVersion.findOne({
    where: { code: "DASS21", status: "active" },
    include: [{ model: QuestionnaireQuestion, as: "questions" }],
    order: [[{ model: QuestionnaireQuestion, as: "questions" }, "itemNumber", "ASC"]]
  });
  if (!version) {
    return null;
  }
  return version;
}

export async function startQuestionnaireSession(userId: string) {
  const consent = await Consent.findOne({
    where: { userId, type: "questionnaire", status: "granted" },
    order: [["decidedAt", "DESC"]]
  });
  if (!consent) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Questionnaire consent is required");
  }

  const version = await getActiveQuestionnaire();
  if (!version) {
    throw new HttpError(409, "QUESTIONNAIRE_NOT_ACTIVE", "No active questionnaire version is available");
  }

  const session = await QuestionnaireSession.create({ userId, versionId: version.id });
  await writeAudit({ actorUserId: userId, action: "questionnaire.session.started", targetType: "questionnaire_session", targetId: session.id });
  return session;
}

export async function submitQuestionnaireSession(userId: string, sessionId: string, answers: ScoreAnswer[]) {
  return sequelize.transaction(async (transaction) => {
    const session = await QuestionnaireSession.findOne({ where: { id: sessionId, userId }, transaction });
    if (!session) {
      throw new HttpError(404, "SESSION_NOT_FOUND", "Questionnaire session not found");
    }
    if (session.status !== "in_progress") {
      throw new HttpError(409, "SESSION_ALREADY_COMPLETED", "Questionnaire session is already completed");
    }

    const version = await QuestionnaireVersion.findByPk(session.versionId, { transaction });
    if (!version) {
      throw new HttpError(409, "QUESTIONNAIRE_VERSION_MISSING", "Questionnaire version is missing");
    }
    const questions = await QuestionnaireQuestion.findAll({ where: { versionId: version.id }, order: [["itemNumber", "ASC"]], transaction });
    const scores = scoreBySubscale(questions, answers, scoringMultiplier(version));

    await QuestionnaireAnswer.bulkCreate(
      answers.map((answer) => ({ sessionId: session.id, questionId: answer.questionId, value: answer.value })),
      { transaction }
    );
    await session.update({ status: "completed", submittedAt: new Date() }, { transaction });
    const report = await QuestionnaireReport.create(
      {
        sessionId: session.id,
        userId,
        versionId: version.id,
        scoringVersion: version.scoringVersion,
        scores,
        limitations: screeningDisclaimer
      },
      { transaction }
    );
    await writeAudit({ actorUserId: userId, action: "questionnaire.report.created", targetType: "questionnaire_report", targetId: report.id });
    return report;
  });
}

export async function listMyQuestionnaireReports(userId: string) {
  return QuestionnaireReport.findAll({
    where: { userId },
    attributes: ["id", "sessionId", "status", "scores", "scoringVersion", "createdAt"],
    order: [["createdAt", "DESC"]]
  });
}

export async function getMyQuestionnaireReport(userId: string, reportId: string) {
  const report = await QuestionnaireReport.findOne({
    where: { id: reportId, userId },
    include: [{ model: QuestionnaireVersion, attributes: ["title", "instrumentVersion", "disclaimer"] }]
  });
  if (!report) {
    throw new HttpError(404, "REPORT_NOT_FOUND", "Questionnaire report not found");
  }
  await writeAudit({ actorUserId: userId, action: "questionnaire.report.read", targetType: "questionnaire_report", targetId: report.id });
  return report;
}

export async function listMyQuestionnaireSessions(userId: string) {
  return QuestionnaireSession.findAll({
    where: { userId, status: { [Op.in]: ["in_progress", "completed"] } },
    attributes: ["id", "status", "startedAt", "submittedAt"],
    order: [["createdAt", "DESC"]]
  });
}
