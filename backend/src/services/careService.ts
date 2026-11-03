import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { Assignment, ConsultationFlow, FollowUpNote, PatientProfile, User, VideoSession } from "../models/index.js";
import type { FollowUpInput } from "../validators/careValidators.js";
import { writeAudit } from "./auditService.js";
import { visiblePatientIds } from "./collaborationService.js";
import { listDepressionStatusChanges } from "./consultationFlowService.js";
import { getVideoSessionForPatient, listVideoReportsForPatient, videoMediaFile } from "./videoService.js";

type Professional = { id: string; role: string };

// Profesional hanya mengakses pasien dengan penugasan aktif yang lolos visiblePatientIds (rujukan; kasus yang sudah ditutup
// hanya untuk profesional yang menutupnya); selain itu disamarkan sebagai 404.
async function requireActiveAssignment(professional: Professional, patientId: string) {
  const assignment = await Assignment.findOne({ where: { professionalId: professional.id, patientId, status: "active" } });
  if (!assignment || (await visiblePatientIds(professional, [patientId])).length === 0) {
    throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient not found");
  }
  return assignment;
}

// Admin membaca rekam semua pasien tanpa penugasan (aksi tulisnya ditolak di route); id selain pasien disamarkan sebagai 404.
async function requireReadAccess(viewer: Professional, patientId: string) {
  if (viewer.role === "admin") {
    if (!(await User.findOne({ where: { id: patientId, role: "patient" }, attributes: ["id"] }))) {
      throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient not found");
    }
    return;
  }
  await requireActiveAssignment(viewer, patientId);
}

type PatientEntry = { assignmentId: string | null; assignedAt: Date | null; patientId: string; patient?: User };

// Admin: semua pasien, tanpa penugasan. Profesional: pasien dengan penugasan aktif yang lolos visiblePatientIds.
async function listPatientEntries(viewer: Professional): Promise<PatientEntry[]> {
  if (viewer.role === "admin") {
    // shortcut: semua pasien dalam satu respons (tab dan pencarian di klien); tambah paginasi bila pasien mencapai ribuan.
    const patients = await User.findAll({ where: { role: "patient" }, attributes: ["id", "fullName", "status"], order: [["createdAt", "DESC"]] });
    return patients.map((patient) => ({ assignmentId: null, assignedAt: null, patientId: patient.id, patient }));
  }
  const active = await Assignment.findAll({
    where: { professionalId: viewer.id, status: "active" },
    include: [{ model: User, as: "patient", attributes: ["id", "fullName", "status"] }],
    order: [["createdAt", "DESC"]]
  });
  const visible = new Set(await visiblePatientIds(viewer, active.map((assignment) => String(assignment.patientId))));
  return active
    .filter((assignment) => visible.has(String(assignment.patientId)))
    .map((assignment) => ({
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

  // Tes = rekaman yang sudah punya hasil skrining.
  const [profiles, latestReports, flows] = await Promise.all([
    PatientProfile.findAll({ where: { userId: { [Op.in]: patientIds } }, attributes: ["userId", "studentId", "university"] }),
    VideoSession.findAll({
      where: { userId: { [Op.in]: patientIds }, status: "recorded", screeningReport: { [Op.ne]: null } },
      attributes: ["userId", "recordedAt"],
      order: [["recordedAt", "DESC"]]
    }),
    ConsultationFlow.findAll({ where: { patientId: { [Op.in]: patientIds } }, attributes: ["patientId", "status", "depressionStatus"], order: [["createdAt", "DESC"]] })
  ]);

  return entries.map((entry) => {
    const profile = profiles.find((item) => String(item.userId) === String(entry.patientId));
    const latest = latestReports.find((report) => String(report.userId) === String(entry.patientId));
    const flow = flows.find((item) => String(item.patientId) === String(entry.patientId));
    return {
      // null untuk admin (semua pasien, tanpa penugasan).
      assignmentId: entry.assignmentId,
      assignedAt: entry.assignedAt,
      patient: {
        id: entry.patientId,
        fullName: entry.patient?.fullName ?? "",
        studentId: profile?.studentId ?? null,
        university: profile?.university ?? null
      },
      lastReportAt: latest?.recordedAt ?? null,
      reportCount: latestReports.filter((report) => String(report.userId) === String(entry.patientId)).length,
      // Status pasien mengikuti alur konsultasi tes terbaru, sama dengan halaman detail pasien.
      consultationStatus: flow?.status ?? null,
      // Status risiko alur yang sama (awal dari model video, dapat diperbarui psikolog/psikiater).
      depressionStatus: flow?.depressionStatus ?? null
    };
  });
}

export async function getPatientRecord(professional: Professional, patientId: string) {
  await requireReadAccess(professional, patientId);
  const [patient, profile, videos, notes, statusChanges] = await Promise.all([
    User.findByPk(patientId, { attributes: ["id", "fullName", "email"] }),
    PatientProfile.findOne({ where: { userId: patientId } }),
    listVideoReportsForPatient(patientId),
    FollowUpNote.findAll({
      where: { patientId },
      include: [{ model: User, as: "author", attributes: ["id", "fullName", "role"] }],
      order: [["createdAt", "DESC"]]
    }),
    listDepressionStatusChanges(patientId)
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

// Rekaman video pasien hanya untuk profesional dengan penugasan aktif dan admin; sesi orang lain disamarkan sebagai 404.
export async function getPatientVideoMedia(professional: Professional, sessionId: string) {
  const session = await VideoSession.findOne({ where: { id: sessionId, status: "recorded" } });
  if (!session) throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  await requireReadAccess(professional, String(session.userId));
  const media = videoMediaFile(session);
  await writeAudit({ actorUserId: professional.id, action: "care.video.media.viewed", targetType: "video_session", targetId: String(session.id) });
  return media;
}

// Catatan menempel pada rekaman tes; rekaman pasien lain disamarkan sebagai 404 oleh requireActiveAssignment.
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
