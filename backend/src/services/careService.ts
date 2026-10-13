import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { Assignment, FollowUpNote, PatientProfile, QuestionnaireReport, User } from "../models/index.js";
import type { FollowUpInput } from "../validators/careValidators.js";
import { writeAudit } from "./auditService.js";
import { listQuestionnaireReportsForPatient } from "./questionnaireService.js";

type Professional = { id: string; role: string };

// Profesional hanya mengakses pasien dengan penugasan aktif; selain itu disamarkan sebagai 404.
async function requireActiveAssignment(professionalId: string, patientId: string) {
  const assignment = await Assignment.findOne({ where: { professionalId, patientId, status: "active" } });
  if (!assignment) throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient not found");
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
  const assignments = await Assignment.findAll({
    where: { professionalId: professional.id, status: "active" },
    include: [{ model: User, as: "patient", attributes: ["id", "fullName", "status"] }],
    order: [["createdAt", "DESC"]]
  });
  const patientIds = assignments.map((assignment) => assignment.patientId);
  if (patientIds.length === 0) return [];

  const [profiles, latestReports] = await Promise.all([
    PatientProfile.findAll({ where: { userId: { [Op.in]: patientIds } }, attributes: ["userId", "studentId", "university"] }),
    QuestionnaireReport.findAll({ where: { userId: { [Op.in]: patientIds } }, attributes: ["userId", "createdAt"], order: [["createdAt", "DESC"]] })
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
      reportCount: latestReports.filter((report) => String(report.userId) === String(assignment.patientId)).length
    };
  });
}

export async function getPatientRecord(professional: Professional, patientId: string) {
  await requireActiveAssignment(professional.id, patientId);
  const [patient, profile, reports, notes] = await Promise.all([
    User.findByPk(patientId, { attributes: ["id", "fullName", "email"] }),
    PatientProfile.findOne({ where: { userId: patientId } }),
    listQuestionnaireReportsForPatient(patientId),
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
    followUps: notes.map((note) => presentNote(note as FollowUpNote & { author?: User }))
  };
}

export async function createFollowUp(professional: Professional, reportId: string, input: FollowUpInput) {
  const report = await QuestionnaireReport.findByPk(reportId, { attributes: ["id", "userId"] });
  if (!report) throw new HttpError(404, "REPORT_NOT_FOUND", "Questionnaire report not found");
  await requireActiveAssignment(professional.id, String(report.userId));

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
  await requireActiveAssignment(professional.id, String(note.patientId));
  await note.update({ status: input.status, note: input.note });
  await writeAudit({ actorUserId: professional.id, action: "care.follow_up.updated", targetType: "follow_up_note", targetId: String(note.id), metadata: { status: input.status } });
  return presentNote(note);
}
