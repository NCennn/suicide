import { Op, type Transaction } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import {
  Consent,
  QuestionnaireAnswer,
  QuestionnaireQuestion,
  QuestionnaireReport,
  QuestionnaireSession,
  QuestionnaireVersion,
  VideoSession,
  sequelize
} from "../models/index.js";
import { writeAudit } from "./auditService.js";
import { createFlow, currentProfessional, listFlowsBySource, presentConsultation, requireNoActiveConsultation } from "./consultationFlowService.js";
import { scoreBySubscale, type ScoreAnswer } from "./questionnaireScoringService.js";
import { interpretScores, predictDepressionClass, readScoringConfig } from "./questionnaireInterpretation.js";

const questionnaireConsentPolicy = "kalbu-questionnaire-consent-v0.1";
const screeningDisclaimer = "Hasil kuesioner adalah skrining awal, bukan diagnosis klinis. Hubungi tenaga profesional jika membutuhkan bantuan.";

function scoringMultiplier(version: QuestionnaireVersion): number {
  return readScoringConfig(version.scoringConfig).multiplier;
}

async function itemCountsByVersion(versionIds: string[]) {
  const unique = [...new Set(versionIds.map(String))];
  const counts = new Map<string, Record<string, number>>();
  if (unique.length === 0) return counts;
  const questions = await QuestionnaireQuestion.findAll({ where: { versionId: { [Op.in]: unique } }, attributes: ["versionId", "subscale"] });
  for (const question of questions) {
    const key = String(question.versionId);
    const bucket = counts.get(key) ?? {};
    bucket[question.subscale] = (bucket[question.subscale] ?? 0) + 1;
    counts.set(key, bucket);
  }
  return counts;
}

type ReportWithVersion = QuestionnaireReport & { QuestionnaireVersion?: QuestionnaireVersion | null };

// Bentuk laporan yang dikirim ke klien: skor mentah + interpretasi dari versi instrumen.
async function presentReports(reports: ReportWithVersion[]) {
  const [counts, flows] = await Promise.all([
    itemCountsByVersion(reports.map((report) => report.versionId)),
    listFlowsBySource("reportId", reports.map((report) => report.id))
  ]);
  return reports.map((report) => {
    const version = report.QuestionnaireVersion ?? null;
    const config = readScoringConfig(version?.scoringConfig);
    const results = interpretScores(report.scores, config, counts.get(String(report.versionId)));
    const flow = flows.get(String(report.id));
    return {
      id: report.id,
      sessionId: report.sessionId,
      status: report.status,
      scores: report.scores,
      scoringVersion: report.scoringVersion,
      createdAt: report.createdAt,
      instrumentTitle: version?.title ?? null,
      disclaimer: version?.disclaimer ?? report.limitations,
      results,
      prediction: predictDepressionClass(results),
      consultation: flow ? presentConsultation(flow) : null,
      // Rekaman video dari tes yang sama: daftar hasil menampilkan satu baris per tes yang membuka laporan video.
      videoSessionId: flow?.videoSessionId ?? null
    };
  });
}

const reportVersionInclude = { model: QuestionnaireVersion, attributes: ["id", "title", "instrumentVersion", "disclaimer", "scoringConfig"] };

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

// Tes terpadu tidak dapat dijeda: kuesioner (tahap 2) harus menyusul rekaman video (tahap 1) yang sama
// dan dikirim paling lambat 60 menit sejak rekaman dimulai; selain itu tes diulang dari tahap 1.
export const testTimeLimitMs = 60 * 60 * 1000;

async function requireTestVideo(userId: string, videoSessionId: string | null, transaction?: Transaction) {
  const video = videoSessionId
    ? await VideoSession.findOne({ where: { id: videoSessionId, userId, status: "recorded" }, attributes: ["id", "startedAt"], transaction })
    : null;
  if (!video || Date.now() - new Date(video.startedAt).valueOf() > testTimeLimitMs) {
    throw new HttpError(409, "TEST_SESSION_EXPIRED", "The test must be completed in one session within 60 minutes; please start again");
  }
  return video;
}

export async function startQuestionnaireSession(userId: string, videoSessionId: string) {
  const consent = await Consent.findOne({
    where: { userId, type: "questionnaire", status: "granted" },
    order: [["decidedAt", "DESC"]]
  });
  if (!consent) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Questionnaire consent is required");
  }
  // Prasyarat profil (nomor orang tua, fakultas/prodi) sudah diperiksa saat tes dimulai (startVideoSession).
  const video = await requireTestVideo(userId, videoSessionId);

  const version = await getActiveQuestionnaire();
  if (!version) {
    throw new HttpError(409, "QUESTIONNAIRE_NOT_ACTIVE", "No active questionnaire version is available");
  }

  // Satu rekaman hanya untuk satu kuesioner; permintaan ulang (mis. respons hilang) mendapat sesi yang sama.
  const [session, created] = await QuestionnaireSession.findOrCreate({
    where: { userId, videoSessionId: video.id },
    defaults: { userId, versionId: version.id, videoSessionId: video.id }
  });
  if (session.status !== "in_progress") {
    throw new HttpError(409, "SESSION_ALREADY_COMPLETED", "Questionnaire session is already completed");
  }
  if (created) {
    await writeAudit({ actorUserId: userId, action: "questionnaire.session.started", targetType: "questionnaire_session", targetId: session.id });
  }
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
    const video = await requireTestVideo(userId, session.videoSessionId, transaction);
    // Tes lain (mis. di tab lain) yang dikirim lebih dulu sudah membuka alur konsultasi.
    // shortcut: dua kiriman yang tepat bersamaan bisa lolos keduanya, kunci baris pasien (FOR UPDATE) bila itu terjadi.
    await requireNoActiveConsultation(userId, transaction);

    const version = await QuestionnaireVersion.findByPk(session.versionId, { transaction });
    if (!version) {
      throw new HttpError(409, "QUESTIONNAIRE_VERSION_MISSING", "Questionnaire version is missing");
    }
    const questions = await QuestionnaireQuestion.findAll({ where: { versionId: version.id }, order: [["itemNumber", "ASC"]], transaction });
    const scores = scoreBySubscale(questions, answers, scoringMultiplier(version));

    await QuestionnaireAnswer.bulkCreate(
      answers.map((answer) => ({ sessionId: session.id, questionId: String(answer.questionId), value: answer.value })),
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

    // Hasil tes baru diproses setelah kedua tahap selesai: satu alur untuk laporan DASS-21 + rekaman video,
    // dalam transaksi yang sama dengan laporan. Status dari DASS-21 (keputusan 2026-10-22: DASS-21 menang bila hasil berbeda).
    const itemCounts: Record<string, number> = {};
    for (const question of questions) itemCounts[question.subscale] = (itemCounts[question.subscale] ?? 0) + 1;
    const prediction = predictDepressionClass(interpretScores(scores, readScoringConfig(version.scoringConfig), itemCounts));
    if (prediction) await createFlow({ reportId: Number(report.id), videoSessionId: Number(video.id) }, Number(userId), prediction, transaction);
    return report;
  });
}

// Pemanggil wajib memastikan hak akses ke patientId (pemilik atau profesional yang ditugaskan).
export async function listQuestionnaireReportsForPatient(patientId: string) {
  const reports = await QuestionnaireReport.findAll({
    where: { userId: patientId },
    include: [reportVersionInclude],
    order: [["createdAt", "DESC"]]
  });
  return presentReports(reports as ReportWithVersion[]);
}

// Hasil laporan terbaru tiap pasien dengan kueri tetap (daftar pasien profesional dan admin). Pemanggil wajib memastikan hak akses ke patientIds.
export async function latestResultsByPatient(patientIds: string[]) {
  const reports = await QuestionnaireReport.findAll({
    where: { userId: { [Op.in]: patientIds } },
    include: [reportVersionInclude],
    order: [["createdAt", "DESC"]]
  });
  // Terbaru dulu, jadi laporan pertama tiap pasien adalah laporan terakhirnya.
  const latest = new Map<string, ReportWithVersion>();
  for (const report of reports as ReportWithVersion[]) if (!latest.has(String(report.userId))) latest.set(String(report.userId), report);
  const presented = await presentReports([...latest.values()]);
  return new Map([...latest.keys()].map((userId, index) => [userId, presented[index].results]));
}

export function listMyQuestionnaireReports(userId: string) {
  return listQuestionnaireReportsForPatient(userId);
}

// actorUserId null = dibaca sistem (laporan untuk WhatsApp orang tua dan pimpinan kampus).
export async function getQuestionnaireReportForPatient(actorUserId: string | null, patientId: string, reportId: string) {
  const report = await QuestionnaireReport.findOne({
    where: { id: reportId, userId: patientId },
    include: [reportVersionInclude]
  });
  if (!report) {
    throw new HttpError(404, "REPORT_NOT_FOUND", "Questionnaire report not found");
  }
  await writeAudit({ actorUserId, action: "questionnaire.report.read", targetType: "questionnaire_report", targetId: report.id });
  const [presented] = await presentReports([report as ReportWithVersion]);
  const { consultation } = presented;
  // Laporan lengkap juga menyebut profesional yang perlu dihubungi di tahap saat ini.
  return { ...presented, consultation: consultation && { ...consultation, professional: await currentProfessional(patientId, consultation.status) } };
}

export function getMyQuestionnaireReport(userId: string, reportId: string) {
  return getQuestionnaireReportForPatient(userId, userId, reportId);
}

export async function listMyQuestionnaireSessions(userId: string) {
  return QuestionnaireSession.findAll({
    where: { userId, status: { [Op.in]: ["in_progress", "completed"] } },
    attributes: ["id", "status", "startedAt", "submittedAt"],
    order: [["createdAt", "DESC"]]
  });
}
