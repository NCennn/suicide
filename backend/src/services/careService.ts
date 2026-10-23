import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { Assignment, ConsultationFlow, FollowUpNote, PatientProfile, QuestionnaireReport, User, VideoSession } from "../models/index.js";
import type { FollowUpInput } from "../validators/careValidators.js";
import { writeAudit } from "./auditService.js";
import { getQuestionnaireReportForPatient, listQuestionnaireReportsForPatient } from "./questionnaireService.js";
import { getVideoSessionForPatient, listVideoReportsForPatient, videoMediaFile } from "./videoService.js";

type Professional = { id: string; role: string };

// Psikolog internal, psikolog, dan psikiater baru melihat pasien setelah dirujuk ke tahapnya
// (dosen -> psikolog internal -> psikolog -> psikiater), walaupun penugasannya sudah ada lebih dulu (ditugaskan admin atau penugasan otomatis lama).
const referralField = {
  psychologist: "recommendedAt",
  external_psychologist: "externalPsychologistRecommendedAt",
  psychiatrist: "psychiatristRecommendedAt"
} as const;

async function visiblePatientIds(professional: Professional, patientIds: string[]) {
  const field = referralField[professional.role as keyof typeof referralField];
  if (!field || patientIds.length === 0) return patientIds;
  const flows = await ConsultationFlow.findAll({
    where: { patientId: { [Op.in]: patientIds.map(Number) }, [field]: { [Op.ne]: null } },
    attributes: ["patientId"]
  });
  const referred = new Set(flows.map((flow) => String(flow.patientId)));
  return patientIds.filter((id) => referred.has(id));
}

// Profesional hanya mengakses pasien dengan penugasan aktif (dan rujukan, untuk psikolog/psikiater); selain itu disamarkan sebagai 404.
async function requireActiveAssignment(professional: Professional, patientId: string) {
  const assignment = await Assignment.findOne({ where: { professionalId: professional.id, patientId, status: "active" } });
  if (!assignment || (await visiblePatientIds(professional, [patientId])).length === 0) {
    throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient not found");
  }
  return assignment;
}

function presentNote(note: FollowUpNote & { author?: User }) {
  return {
    id: note.id,
    reportId: note.reportId,
    status: note.status,
    note: note.note,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    author: note.author ? { id: note.author.id, fullName: note.author.fullName, role: note.author.role } : null
  };
}

export async function listMyPatients(professional: Professional) {
  const active = await Assignment.findAll({
    where: { professionalId: professional.id, status: "active" },
    include: [{ model: User, as: "patient", attributes: ["id", "fullName", "status"] }],
    order: [["createdAt", "DESC"]]
  });
  const visible = new Set(await visiblePatientIds(professional, active.map((assignment) => String(assignment.patientId))));
  const assignments = active.filter((assignment) => visible.has(String(assignment.patientId)));
  const patientIds = assignments.map((assignment) => assignment.patientId);
  if (patientIds.length === 0) return [];

  const [profiles, latestReports, flows] = await Promise.all([
    PatientProfile.findAll({ where: { userId: { [Op.in]: patientIds } }, attributes: ["userId", "studentId", "university"] }),
    QuestionnaireReport.findAll({ where: { userId: { [Op.in]: patientIds } }, attributes: ["userId", "createdAt"], order: [["createdAt", "DESC"]] }),
    ConsultationFlow.findAll({ where: { patientId: { [Op.in]: patientIds } }, attributes: ["patientId", "status", "depressionStatus"], order: [["createdAt", "DESC"]] })
  ]);

  // shortcut: one report query per patient, fine for a few dozen patients; batch it if lists grow large.
  const latestResults = new Map(
    await Promise.all(
      patientIds.map(async (id) => [String(id), (await listQuestionnaireReportsForPatient(String(id)))[0]?.results ?? null] as const)
    )
  );

  return assignments.map((assignment) => {
    const patient = (assignment as Assignment & { patient?: User }).patient;
    const profile = profiles.find((item) => String(item.userId) === String(assignment.patientId));
    const latest = latestReports.find((report) => String(report.userId) === String(assignment.patientId));
    const flow = flows.find((item) => String(item.patientId) === String(assignment.patientId));
    return {
      assignmentId: assignment.id,
      assignedAt: assignment.createdAt,
      patient: {
        id: assignment.patientId,
        fullName: patient?.fullName ?? "",
        studentId: profile?.studentId ?? null,
        university: profile?.university ?? null
      },
      lastReportAt: latest?.createdAt ?? null,
      latestResults: latestResults.get(String(assignment.patientId)) ?? null,
      reportCount: latestReports.filter((report) => String(report.userId) === String(assignment.patientId)).length,
      // Status pasien mengikuti alur konsultasi tes terbaru, sama dengan halaman detail pasien.
      consultationStatus: flow?.status ?? null,
      // Status depresi alur yang sama (awal dari DASS-21, dapat diperbarui psikolog/psikiater); null untuk alur lama.
      depressionStatus: flow?.depressionStatus ?? null
    };
  });
}

export async function getPatientRecord(professional: Professional, patientId: string) {
  await requireActiveAssignment(professional, patientId);
  const [patient, profile, reports, videos, notes] = await Promise.all([
    User.findByPk(patientId, { attributes: ["id", "fullName", "email"] }),
    PatientProfile.findOne({ where: { userId: patientId } }),
    listQuestionnaireReportsForPatient(patientId),
    listVideoReportsForPatient(patientId),
    FollowUpNote.findAll({
      where: { patientId },
      include: [{ model: User, as: "author", attributes: ["id", "fullName", "role"] }],
      order: [["createdAt", "DESC"]]
    })
  ]);
  if (!patient) throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient not found");
  await writeAudit({ actorUserId: professional.id, action: "care.patient_record.read", targetType: "user", targetId: patientId });

  return {
    patient: {
      id: patient.id,
      fullName: patient.fullName,
      email: patient.email,
      studentId: profile?.studentId ?? null,
      university: profile?.university ?? null,
      sex: profile?.sex ?? null,
      phone: profile?.phone ?? null
    },
    reports,
    videos,
    followUps: notes.map((note) => presentNote(note as FollowUpNote & { author?: User }))
  };
}

// Laporan lengkap (sama dengan yang dilihat pasien) hanya untuk profesional dengan penugasan aktif.
export async function getPatientReport(professional: Professional, patientId: string, reportId: string) {
  await requireActiveAssignment(professional, patientId);
  return getQuestionnaireReportForPatient(professional.id, patientId, reportId);
}

export async function getPatientVideoReport(professional: Professional, patientId: string, sessionId: string) {
  await requireActiveAssignment(professional, patientId);
  const session = await getVideoSessionForPatient(patientId, sessionId);
  await writeAudit({ actorUserId: professional.id, action: "care.video.report.read", targetType: "video_session", targetId: String(session.id) });
  return session;
}

// Rekaman video pasien hanya untuk profesional dengan penugasan aktif; sesi orang lain disamarkan sebagai 404.
export async function getPatientVideoMedia(professional: Professional, sessionId: string) {
  const session = await VideoSession.findOne({ where: { id: sessionId, status: "recorded" } });
  if (!session) throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  await requireActiveAssignment(professional, String(session.userId));
  const media = videoMediaFile(session);
  await writeAudit({ actorUserId: professional.id, action: "care.video.media.viewed", targetType: "video_session", targetId: String(session.id) });
  return media;
}

export async function createFollowUp(professional: Professional, reportId: string, input: FollowUpInput) {
  const report = await QuestionnaireReport.findByPk(reportId, { attributes: ["id", "userId"] });
  if (!report) throw new HttpError(404, "REPORT_NOT_FOUND", "Questionnaire report not found");
  await requireActiveAssignment(professional, String(report.userId));

  const note = await FollowUpNote.create({
    reportId: Number(report.id),
    patientId: Number(report.userId),
    authorId: Number(professional.id),
    status: input.status,
    note: input.note
  });
  // Isi catatan tidak ditulis ke audit log.
  await writeAudit({ actorUserId: professional.id, action: "care.follow_up.created", targetType: "follow_up_note", targetId: String(note.id), metadata: { status: input.status } });
  return presentNote(note);
}

export async function updateFollowUp(professional: Professional, noteId: string, input: FollowUpInput) {
  const note = await FollowUpNote.findByPk(noteId);
  if (!note || String(note.authorId) !== String(professional.id)) throw new HttpError(404, "FOLLOW_UP_NOT_FOUND", "Follow-up note not found");
  await requireActiveAssignment(professional, String(note.patientId));
  await note.update({ status: input.status, note: input.note });
  await writeAudit({ actorUserId: professional.id, action: "care.follow_up.updated", targetType: "follow_up_note", targetId: String(note.id), metadata: { status: input.status } });
  return presentNote(note);
}
