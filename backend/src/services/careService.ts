import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import {
  Assignment,
  DepressionStatusChange,
  FollowUpNote,
  PatientProfile,
  User,
  VideoSession,
  sequelize,
  type DepressionStatus
} from "../models/index.js";
import { patientRoles } from "../models/roles.js";
import type { FollowUpInput } from "../validators/careValidators.js";
import { writeAudit } from "./auditService.js";
import { enqueueScreeningWhatsapp } from "./screeningWhatsappService.js";
import { getVideoSessionForPatient, listStatusChangesForSessions, listVideoReportsForPatient, videoMediaFile } from "./videoService.js";

type Professional = { id: string; role: string };

// Profesional hanya mengakses pasien dengan penugasan aktif; selain itu disamarkan sebagai 404.
async function requireActiveAssignment(professional: Professional, patientId: string) {
  const assignment = await Assignment.findOne({ where: { professionalId: professional.id, patientId, status: "active" } });
  if (!assignment) {
    throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient not found");
  }
  return assignment;
}

async function requireReadAccess(viewer: Professional, patientId: string) {
  if (viewer.role === "admin") {
    if (!(await User.findOne({ where: { id: patientId, role: { [Op.in]: [...patientRoles] } }, attributes: ["id"] }))) {
      throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient not found");
    }
    return;
  }
  await requireActiveAssignment(viewer, patientId);
}

type PatientEntry = { assignmentId: string | null; assignedAt: Date | null; patientId: string; patient?: User };

async function listPatientEntries(viewer: Professional): Promise<PatientEntry[]> {
  if (viewer.role === "admin") {
    const patients = await User.findAll({ where: { role: { [Op.in]: [...patientRoles] } }, attributes: ["id", "fullName", "status"], order: [["createdAt", "DESC"]] });
    return patients.map((patient) => ({ assignmentId: null, assignedAt: null, patientId: patient.id, patient }));
  }
  const active = await Assignment.findAll({
    where: { professionalId: viewer.id, status: "active" },
    include: [{ model: User, as: "patient", attributes: ["id", "fullName", "status"] }],
    order: [["createdAt", "DESC"]]
  });
  return active.map((assignment) => ({
    assignmentId: assignment.id,
    assignedAt: assignment.createdAt,
    patientId: assignment.patientId,
    patient: (assignment as Assignment & { patient?: User }).patient
  }));
}

function presentNote(note: FollowUpNote & { author?: User }) {
  return {
    id: note.id,
    videoSessionId: note.videoSessionId,
    status: note.status,
    note: note.note,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    author: note.author ? { id: note.author.id, fullName: note.author.fullName, role: note.author.role } : null
  };
}

export async function listMyPatients(professional: Professional) {
  const entries = await listPatientEntries(professional);
  const patientIds = entries.map((entry) => entry.patientId);
  if (patientIds.length === 0) return [];

  const latestReports = await VideoSession.findAll({
    where: { userId: { [Op.in]: patientIds }, status: "recorded", screeningReport: { [Op.ne]: null } },
    attributes: ["userId", "recordedAt", "depressionStatus"],
    order: [["recordedAt", "DESC"]]
  });

  return entries.map((entry) => {
    const latest = latestReports.find((report) => String(report.userId) === String(entry.patientId));
    return {
      assignmentId: entry.assignmentId,
      assignedAt: entry.assignedAt,
      patient: {
        id: entry.patientId,
        fullName: entry.patient?.fullName ?? ""
      },
      lastReportAt: latest?.recordedAt ?? null,
      reportCount: latestReports.filter((report) => String(report.userId) === String(entry.patientId)).length,
      depressionStatus: latest?.depressionStatus ?? null
    };
  });
}

export async function getPatientRecord(professional: Professional, patientId: string) {
  await requireReadAccess(professional, patientId);
  const [patient, profile, videos, notes] = await Promise.all([
    User.findByPk(patientId, { attributes: ["id", "fullName", "email"] }),
    PatientProfile.findOne({ where: { userId: patientId } }),
    listVideoReportsForPatient(patientId),
    FollowUpNote.findAll({
      where: { patientId },
      include: [{ model: User, as: "author", attributes: ["id", "fullName", "role"] }],
      order: [["createdAt", "DESC"]]
    })
  ]);
  if (!patient) throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient not found");
  const statusChanges = await listStatusChangesForSessions(videos.map((video) => video.id));
  await writeAudit({ actorUserId: professional.id, action: "care.patient_record.read", targetType: "user", targetId: patientId });

  return {
    patient: {
      id: patient.id,
      fullName: patient.fullName,
      email: patient.email,
      age: profile?.age ?? null,
      activity: profile?.activity ?? null,
      sex: profile?.sex ?? null,
      phone: profile?.phone ?? null
    },
    videos,
    followUps: notes.map((note) => presentNote(note as FollowUpNote & { author?: User })),
    statusChanges
  };
}

export async function getPatientVideoReport(professional: Professional, patientId: string, sessionId: string) {
  await requireReadAccess(professional, patientId);
  const session = await getVideoSessionForPatient(patientId, sessionId);
  await writeAudit({ actorUserId: professional.id, action: "care.video.report.read", targetType: "video_session", targetId: String(session.id) });
  return session;
}

export async function getPatientVideoMedia(professional: Professional, sessionId: string) {
  const session = await VideoSession.findOne({ where: { id: sessionId, status: "recorded" } });
  if (!session) throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  await requireReadAccess(professional, String(session.userId));
  const media = videoMediaFile(session);
  await writeAudit({ actorUserId: professional.id, action: "care.video.media.viewed", targetType: "video_session", targetId: String(session.id) });
  return media;
}

export async function createFollowUp(professional: Professional, sessionId: string, input: FollowUpInput) {
  const session = await VideoSession.findOne({ where: { id: sessionId, status: "recorded" }, attributes: ["id", "userId"] });
  if (!session) throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  await requireActiveAssignment(professional, String(session.userId));

  const note = await FollowUpNote.create({
    videoSessionId: Number(session.id),
    patientId: Number(session.userId),
    authorId: Number(professional.id),
    status: input.status,
    note: input.note
  });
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

const depressionStatusEditors = ["psychologist", "psychiatrist"];

export async function updateDepressionStatus(professional: Professional, sessionId: string, status: DepressionStatus, note: string) {
  if (!depressionStatusEditors.includes(professional.role)) {
    throw new HttpError(403, "FORBIDDEN", "Your role cannot change the depression status");
  }
  const session = await VideoSession.findOne({ where: { id: sessionId, status: "recorded" } });
  if (!session) throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  await requireActiveAssignment(professional, String(session.userId));

  const from = session.depressionStatus;
  if (!from) throw new HttpError(409, "DEPRESSION_STATUS_UNAVAILABLE", "This screening has no depression status");
  if (from === status) return { depressionStatus: from };

  await sequelize.transaction(async (transaction) => {
    const [updated] = await VideoSession.update(
      { depressionStatus: status },
      { where: { id: session.id, depressionStatus: from }, transaction }
    );
    if (updated === 0) throw new HttpError(409, "DEPRESSION_STATUS_CHANGED", "Depression status has already changed");
    await session.reload({ transaction });
    const change = await DepressionStatusChange.create(
      { videoSessionId: Number(session.id), fromStatus: from, toStatus: status, note, changedBy: Number(professional.id) },
      { transaction }
    );
    await enqueueScreeningWhatsapp(session, status, transaction, true, change.id);
  });

  await writeAudit({
    actorUserId: professional.id,
    action: "video.depression_status_changed",
    targetType: "video_session",
    targetId: String(session.id),
    metadata: { from, to: status }
  });
  return { depressionStatus: status };
}

export async function listAllTestResults(adminId: string) {
  const sessions = await VideoSession.findAll({
    where: { status: "recorded", screeningReport: { [Op.ne]: null } },
    include: [{ model: User, attributes: ["id", "fullName", "email"], where: { role: { [Op.in]: [...patientRoles] } } }],
    attributes: ["id", "userId", "recordedAt", "screeningReport", "depressionStatus", "phq9"],
    order: [
      ["recordedAt", "DESC"],
      ["id", "DESC"]
    ],
    limit: 500
  });

  const sessionIds = sessions.map((session) => Number(session.id));
  const changes = sessionIds.length
    ? await DepressionStatusChange.findAll({
        where: { videoSessionId: { [Op.in]: sessionIds } },
        attributes: ["videoSessionId"]
      })
    : [];
  const reviewedIds = new Set(changes.map((change) => String(change.videoSessionId)));

  await writeAudit({ actorUserId: adminId, action: "admin.test_results.list", targetType: "video_session" });

  return sessions.map((session) => {
    const patient = (session as VideoSession & { User?: User }).User;
    const report = session.screeningReport as {
      results?: Array<{ prediction?: string }>;
      simulation?: unknown;
    } | null;

    return {
      id: String(session.id),
      recordedAt: session.recordedAt,
      patient: {
        id: String(patient?.id ?? session.userId),
        fullName: patient?.fullName ?? "",
        email: patient?.email ?? ""
      },
      depressionStatus: session.depressionStatus ?? null,
      initialPrediction: report?.results?.[0]?.prediction ?? null,
      phq9TotalScore: session.phq9?.totalScore ?? null,
      phq9Question9Positive: Boolean(session.phq9 && session.phq9.answers[8] > 0),
      reviewed: reviewedIds.has(String(session.id)),
      ...(report?.simulation ? { simulation: report.simulation } : {})
    };
  });
}
