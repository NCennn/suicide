import { Op, type Transaction } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import {
  Assignment,
  CampusLeaderContact,
  ConsultationFlow,
  DepressionStatusChange,
  FollowUpNote,
  Notification,
  PatientProfile,
  User,
  WhatsappOutbox,
  depressionClasses,
  sequelize,
  type ConsultationStatus,
  type ConsultationTrack,
  type DepressionStatus,
  type FollowUpStatus,
  type WhatsappRecipient
} from "../models/index.js";
import { writeAudit } from "./auditService.js";
import { leaderScope } from "./campusLeaderService.js";
import { autoAssignByRole } from "./collaborationService.js";

type Professional = { id: string; role: string };
export type StepState = "done" | "current" | "upcoming" | "skipped";

// Tahapan alur konsultasi; dipakai stepper dan pesan WhatsApp ke orang tua.
export const consultationSteps: Record<ConsultationTrack, string[]> = {
  lecturer_only: ["Hasil skrining", "Konsultasi dosen", "Selesai"],
  lecturer_then_psychologist: [
    "Hasil skrining",
    "Konsultasi dosen",
    "Rekomendasi dosen",
    "Konsultasi psikolog internal",
    "Rekomendasi psikolog internal",
    "Konsultasi psikolog",
    "Rekomendasi psikolog",
    "Konsultasi psikiater",
    "Selesai"
  ]
};

const stageSteps: Record<Exclude<ConsultationStatus, "completed">, string> = {
  with_lecturer: "Konsultasi dosen",
  with_psychologist: "Konsultasi psikolog internal",
  with_external_psychologist: "Konsultasi psikolog",
  with_psychiatrist: "Konsultasi psikiater"
};

// Peran profesional yang menangani tiap tahap.
const stageRoles: Record<Exclude<ConsultationStatus, "completed">, string> = {
  with_lecturer: "lecturer",
  with_psychologist: "psychologist",
  with_external_psychologist: "external_psychologist",
  with_psychiatrist: "psychiatrist"
};

export function currentStepIndex(track: ConsultationTrack, status: ConsultationStatus): number {
  const steps = consultationSteps[track];
  if (status === "completed") return steps.length - 1;
  return steps.indexOf(stageSteps[status]);
}

type StepFlow = Pick<ConsultationFlow, "track" | "status" | "recommendedAt"> & {
  externalPsychologistRecommendedAt?: Date | null;
  psychiatristRecommendedAt?: Date | null;
};

export function stepStates(flow: StepFlow): Array<{ label: string; state: StepState }> {
  const steps = consultationSteps[flow.track];
  const current = currentStepIndex(flow.track, flow.status);
  // Alur ditutup sebelum rujukan berikutnya: tahap setelah konsultasi terakhir dilewati.
  const lastConsultation = flow.psychiatristRecommendedAt
    ? "Konsultasi psikiater"
    : flow.externalPsychologistRecommendedAt
      ? "Konsultasi psikolog"
      : flow.recommendedAt
        ? "Konsultasi psikolog internal"
        : "Konsultasi dosen";
  const lastReached = steps.indexOf(lastConsultation);
  return steps.map((label, index) => {
    if (flow.status === "completed") return { label, state: index > lastReached && index < steps.length - 1 ? "skipped" : "done" };
    if (index < current) return { label, state: "done" };
    return { label, state: index === current ? "current" : "upcoming" };
  });
}

// Data dari aplikasi ditulis per baris agar mudah dibaca: nama, tahap, profesional pendamping (bila sudah ada), dan, untuk alur tes terpadu
// (consent v0.4), status hasil skrining; skor tidak pernah dikirim.
export function whatsappMessage(
  patientName: string,
  track: ConsultationTrack,
  status: ConsultationStatus,
  depressionStatus: DepressionStatus | null = null,
  recipient: WhatsappRecipient = "parent",
  professionalName: string | null = null
): string {
  const rows = [
    `Nama: ${recipient === "parent" ? "ananda " : ""}${patientName}`,
    `Tahap: ${consultationSteps[track][currentStepIndex(track, status)]}`,
    professionalName ? `Profesional pendamping: ${professionalName}` : null,
    depressionStatus ? `Status hasil skrining: ${depressionClasses[depressionStatus].label} (skrining awal, bukan diagnosis)` : null
  ];
  return [
    "Yth. Bapak/Ibu, kami informasikan bahwa pendampingan mahasiswa di aplikasi Lenntera atas nama:",
    rows.filter(Boolean).join("\n"),
    "Pesan ini bersifat rahasia dan dikirim otomatis, mohon tidak dibalas."
  ].join("\n\n");
}

export function presentConsultation(flow: ConsultationFlow) {
  return {
    id: flow.id,
    track: flow.track,
    status: flow.status,
    depressionStatus: flow.depressionStatus ?? null,
    steps: stepStates(flow),
    recommendedAt: flow.recommendedAt ?? null,
    externalPsychologistRecommendedAt: flow.externalPsychologistRecommendedAt ?? null,
    psychiatristRecommendedAt: flow.psychiatristRecommendedAt ?? null,
    completedAt: flow.completedAt ?? null,
    updatedAt: flow.updatedAt
  };
}

// Halaman laporan: profesional yang perlu dihubungi pasien di tahap saat ini (penugasan aktif terbaru dengan peran tahap itu).
// null bila alur sudah selesai atau tahap ini belum punya penugasan.
export async function currentProfessional(patientId: number | string, status: ConsultationStatus) {
  if (status === "completed") return null;
  const assignment = await Assignment.findOne({
    where: { patientId, status: "active" },
    include: [{ model: User, as: "professional", attributes: ["fullName", "role"], where: { role: stageRoles[status] } }],
    order: [["createdAt", "DESC"]]
  });
  const professional = (assignment as (Assignment & { professional?: User }) | null)?.professional;
  return professional ? { fullName: professional.fullName, role: professional.role } : null;
}

// Orang tua selalu; pimpinan kampus hanya untuk alur tes terpadu (punya status depresi = consent v0.4), alur lama tetap ke orang tua saja.
// withReport: pesan setelah tes membawa laporan hasil tes, pesan perubahan status depresi membawa laporan peninjauan perubahan itu
// (statusChangeId); perubahan tahap cukup teks.
async function enqueueWhatsapp(flow: ConsultationFlow, transaction: Transaction, withReport = false, statusChangeId?: number) {
  const profile = await PatientProfile.findOne({ where: { userId: flow.patientId }, attributes: ["parentWhatsapp", "faculty", "studyProgram"], transaction });
  // Akun lama tanpa nomor orang tua: alur tetap berjalan, hanya WhatsApp ke orang tua yang tidak dikirim.
  const targets: Array<{ toNumber: string; recipient: WhatsappRecipient }> = profile?.parentWhatsapp ? [{ toNumber: profile.parentWhatsapp, recipient: "parent" }] : [];
  if (profile && flow.depressionStatus) {
    const leaders = await CampusLeaderContact.findAll({ where: leaderScope(profile), attributes: ["whatsapp"], transaction });
    targets.push(...leaders.map((leader) => ({ toNumber: leader.whatsapp, recipient: "campus_leader" as const })));
  }

  // Notifikasi langsung ke psikolog yang ditugaskan (bila ada) setelah tes selesai.
  const assignedPsychologists = await Assignment.findAll({
    where: { patientId: flow.patientId, status: "active" },
    include: [{ model: User, as: "professional", attributes: ["whatsapp", "role"], where: { role: ["psychologist", "external_psychologist"], status: "active", whatsapp: { [Op.ne]: null } } }],
    transaction
  });
  for (const a of assignedPsychologists) {
    const prof = (a as Assignment & { professional?: User }).professional;
    if (prof?.whatsapp) targets.push({ toNumber: prof.whatsapp, recipient: "professional" as const });
  }

  // Notifikasi ke semua perawat spesialis jiwa aktif yang punya nomor WhatsApp.
  const nurses = await User.findAll({
    where: { role: "psychiatric_nurse", status: "active", whatsapp: { [Op.ne]: null } },
    attributes: ["whatsapp"],
    transaction
  });
  for (const nurse of nurses) {
    if (nurse.whatsapp) targets.push({ toNumber: nurse.whatsapp, recipient: "professional" as const });
  }

  if (targets.length === 0) return;
  await WhatsappOutbox.bulkCreate(
    targets.map((target) => ({
      ...target,
      flowId: flow.id,
      flowStatus: flow.status,
      depressionStatus: flow.depressionStatus ?? null,
      withReport: target.recipient === "professional" ? false : withReport,
      statusChangeId: target.recipient === "professional" ? undefined : statusChangeId,
      kind: target.recipient === "professional" ? ("new_patient" as const) : ("consultation" as const)
    })),
    { transaction }
  );
}

async function notifyPatient(flow: ConsultationFlow, transaction: Transaction) {
  await Notification.create(
    { userId: String(flow.patientId), type: "consultation.updated", payload: { flowId: flow.id, videoSessionId: flow.videoSessionId, status: flow.status } },
    { transaction }
  );
}

// Dipanggil di dalam transaksi penyimpanan hasil skrining video agar setiap tes selalu punya alur.
// Status awal = kelas model video; perubahan berikutnya oleh profesional lewat updateDepressionStatus.
export async function createFlow(videoSessionId: number, patientId: number, status: DepressionStatus, transaction: Transaction) {
  const flow = await ConsultationFlow.create(
    { videoSessionId, patientId, track: depressionClasses[status].track, depressionStatus: status },
    { transaction }
  );
  await enqueueWhatsapp(flow, transaction, true);
  await notifyPatient(flow, transaction);
  // Dosen tidak ditugaskan otomatis: setelah tes pasien memasukkan nomor HP dosen pendampingnya (assignLecturerByPhone).
  await writeAudit({
    actorUserId: null,
    action: "consultation.started",
    targetType: "consultation_flow",
    targetId: String(flow.id),
    metadata: { track: flow.track, depressionStatus: flow.depressionStatus }
  });
  return flow;
}

// Satu tes per periode konsultasi: tes baru ditolak selama alur tes sebelumnya belum ditutup profesional (completeConsultation).
export async function requireNoActiveConsultation(patientId: number | string, transaction?: Transaction) {
  const active = await ConsultationFlow.count({ where: { patientId, status: { [Op.ne]: "completed" } }, transaction });
  if (active > 0) throw new HttpError(409, "CONSULTATION_IN_PROGRESS", "A new test is available after your current consultation is completed");
}

export async function listFlowsBySource(key: "videoSessionId", ids: Array<string | number>) {
  if (ids.length === 0) return new Map<string, ConsultationFlow>();
  const flows = await ConsultationFlow.findAll({ where: { [key]: { [Op.in]: ids.map(Number) } } });
  return new Map(flows.map((flow) => [String(flow[key]), flow]));
}

// Hanya profesional dengan penugasan aktif ke pasien; selain itu disamarkan sebagai 404.
async function requireFlowForProfessional(professional: Professional, flowId: string) {
  const flow = await ConsultationFlow.findByPk(flowId);
  const assigned = flow && (await Assignment.count({ where: { professionalId: professional.id, patientId: flow.patientId, status: "active" } })) > 0;
  if (!flow || !assigned) throw new HttpError(404, "CONSULTATION_NOT_FOUND", "Consultation not found");
  return flow;
}

type TransitionNote = { authorId: string; status: FollowUpStatus; text: string };

// Update bersyarat pada tahap lama: dua aksi bersamaan tidak bisa sama-sama berhasil.
// Setiap perubahan tahap dikirim ulang ke WhatsApp orang tua dan pimpinan kampus.
// Catatan wajib rujuk/selesai disimpan di transaksi yang sama sebagai catatan pendampingan (hanya terlihat profesional).
async function transition(flow: ConsultationFlow, from: { status: ConsultationStatus }, changes: Partial<ConsultationFlow>, note?: TransitionNote) {
  const created = await sequelize.transaction(async (transaction) => {
    const [updated] = await ConsultationFlow.update(changes, { where: { id: flow.id, ...from }, transaction });
    if (updated === 0) throw new HttpError(409, "CONSULTATION_STATUS_CHANGED", "Consultation status has already changed");
    await flow.reload({ transaction });
    await enqueueWhatsapp(flow, transaction);
    await notifyPatient(flow, transaction);
    return note
      ? FollowUpNote.create(
          { videoSessionId: flow.videoSessionId, patientId: flow.patientId, authorId: Number(note.authorId), status: note.status, note: note.text },
          { transaction }
        )
      : null;
  });
  // Isi catatan tidak ditulis ke audit log, sama dengan catatan pendampingan biasa.
  if (note && created) {
    await writeAudit({ actorUserId: note.authorId, action: "care.follow_up.created", targetType: "follow_up_note", targetId: String(created.id), metadata: { status: note.status } });
  }
  return flow;
}

type ReferralRole = "psychologist" | "external_psychologist" | "psychiatrist";
type Referral = {
  referrer: string;
  from: ConsultationStatus;
  to: ConsultationStatus;
  reason: string;
  // Status catatan pendampingan untuk catatan wajib saat merujuk.
  noteStatus: FollowUpStatus;
  mark: (by: number, at: Date) => Partial<ConsultationFlow>;
};

// Rujukan berjenjang dosen -> psikolog internal -> psikolog -> psikiater; tiap tahap hanya dirujuk oleh profesional tahap sebelumnya.
const referrals: Record<ReferralRole, Referral> = {
  psychologist: {
    referrer: "lecturer",
    from: "with_lecturer",
    to: "with_psychologist",
    reason: "Rekomendasi dosen pendamping",
    noteStatus: "psychologist_referral",
    mark: (by, at) => ({ recommendedBy: by, recommendedAt: at })
  },
  external_psychologist: {
    referrer: "psychologist",
    from: "with_psychologist",
    to: "with_external_psychologist",
    reason: "Rekomendasi psikolog internal",
    noteStatus: "external_psychologist",
    mark: (by, at) => ({ externalPsychologistRecommendedBy: by, externalPsychologistRecommendedAt: at })
  },
  psychiatrist: {
    referrer: "external_psychologist",
    from: "with_external_psychologist",
    to: "with_psychiatrist",
    reason: "Rekomendasi psikolog pendamping",
    noteStatus: "psychiatrist_referral",
    mark: (by, at) => ({ psychiatristRecommendedBy: by, psychiatristRecommendedAt: at })
  }
};

// Menugaskan profesional tahap berikutnya; null dari autoAssignByRole juga berarti pasien sudah punya profesional aktif dengan peran itu.
async function assignNextStage(patientId: number, role: ReferralRole, reason: string) {
  if (await autoAssignByRole(String(patientId), role, reason)) return;
  const existing = await Assignment.findOne({
    where: { patientId, status: "active" },
    include: [{ model: User, as: "professional", attributes: ["role"], where: { role } }]
  });
  if (!existing) throw new HttpError(409, `NO_${role.toUpperCase()}_AVAILABLE`, `No ${role.replace("_", " ")} is available yet`);
}

async function refer(professional: Professional, flowId: string, role: ReferralRole, note: string) {
  const referral = referrals[role];
  if (professional.role !== referral.referrer) throw new HttpError(403, "FORBIDDEN", `Your role cannot recommend a ${role.replace("_", " ")}`);
  const flow = await requireFlowForProfessional(professional, flowId);
  if (flow.status !== referral.from) throw new HttpError(409, "CONSULTATION_STATUS_CHANGED", "Consultation status has already changed");

  await assignNextStage(flow.patientId, role, referral.reason);
  // Dosen juga boleh merujuk hasil normal/ringan (keputusan 2026-10-22); alur pindah ke jalur rujukan.
  await transition(
    flow,
    { status: referral.from },
    { status: referral.to, track: "lecturer_then_psychologist", ...referral.mark(Number(professional.id), new Date()) },
    { authorId: professional.id, status: referral.noteStatus, text: note }
  );
  await writeAudit({ actorUserId: professional.id, action: `consultation.${role}_recommended`, targetType: "consultation_flow", targetId: String(flow.id) });
  return presentConsultation(flow);
}

export function recommendPsychologist(professional: Professional, flowId: string, note: string) {
  return refer(professional, flowId, "psychologist", note);
}

export function recommendExternalPsychologist(professional: Professional, flowId: string, note: string) {
  return refer(professional, flowId, "external_psychologist", note);
}

export function recommendPsychiatrist(professional: Professional, flowId: string, note: string) {
  return refer(professional, flowId, "psychiatrist", note);
}

export async function completeConsultation(professional: Professional, flowId: string, note: string) {
  const flow = await requireFlowForProfessional(professional, flowId);
  // Profesional di tahap aktif boleh menutup alur kapan saja (pasien dinilai tidak perlu konsultasi lanjutan).
  const stageByRole: Record<string, ConsultationStatus> = {
    lecturer: "with_lecturer",
    psychologist: "with_psychologist",
    external_psychologist: "with_external_psychologist",
    psychiatrist: "with_psychiatrist"
  };
  const from: ConsultationStatus | null = stageByRole[professional.role] ?? null;
  if (!from || flow.status !== from) {
    throw new HttpError(409, "CONSULTATION_STATUS_CHANGED", "This consultation is not at your stage");
  }
  await transition(
    flow,
    { status: from },
    { status: "completed", completedBy: Number(professional.id), completedAt: new Date() },
    { authorId: professional.id, status: "completed", text: note }
  );
  await writeAudit({ actorUserId: professional.id, action: "consultation.completed", targetType: "consultation_flow", targetId: String(flow.id) });
  return presentConsultation(flow);
}

// Psikolog internal, psikolog, dan psikiater yang ditugaskan meninjau dan dapat memperbarui status selama alur di tahap mereka;
// dosen hanya memutuskan selesai/rujuk.
const depressionStatusEditors = ["psychologist", "external_psychologist", "psychiatrist"];

// Alasan wajib disimpan bersama perubahannya; laporan peninjauan perubahan itu (Docs/06 keputusan P) dikirim ke
// orang tua dan pimpinan kampus. Update bersyarat pada status lama, seperti transition().
export async function updateDepressionStatus(professional: Professional, flowId: string, status: DepressionStatus, note: string) {
  if (!depressionStatusEditors.includes(professional.role)) throw new HttpError(403, "FORBIDDEN", "Your role cannot change the depression status");
  const flow = await requireFlowForProfessional(professional, flowId);
  // Penugasan perujuk tetap aktif setelah merujuk, jadi tahap yang menentukan: setelah merujuk (atau alur selesai) status tidak bisa diubah lagi.
  const stage: ConsultationStatus = flow.status;
  if (stage === "completed" || stageRoles[stage] !== professional.role) {
    throw new HttpError(409, "CONSULTATION_STATUS_CHANGED", "This consultation is not at your stage");
  }
  const from = flow.depressionStatus;
  // Alur lama tidak punya status maupun consent pengiriman status ke orang tua/pimpinan kampus.
  if (!from) throw new HttpError(409, "DEPRESSION_STATUS_UNAVAILABLE", "This consultation has no depression status");
  if (from === status) return presentConsultation(flow);
  await sequelize.transaction(async (transaction) => {
    const [updated] = await ConsultationFlow.update({ depressionStatus: status }, { where: { id: flow.id, depressionStatus: from }, transaction });
    if (updated === 0) throw new HttpError(409, "CONSULTATION_STATUS_CHANGED", "Consultation status has already changed");
    await flow.reload({ transaction });
    const change = await DepressionStatusChange.create({ flowId: flow.id, fromStatus: from, toStatus: status, note, changedBy: Number(professional.id) }, { transaction });
    await enqueueWhatsapp(flow, transaction, true, change.id);
    await notifyPatient(flow, transaction);
  });
  // Log perubahan: siapa, kapan (created_at), dari, dan ke status apa; isi alasan tidak ditulis, sama dengan catatan pendampingan.
  await writeAudit({
    actorUserId: professional.id,
    action: "consultation.depression_status_changed",
    targetType: "consultation_flow",
    targetId: String(flow.id),
    metadata: { from, to: status }
  });
  return presentConsultation(flow);
}

// Perubahan status alur-alur ini, terbaru dulu; tiap perubahan punya laporan peninjauan sendiri (Riwayat tes, laporan tes, WhatsApp).
export async function listStatusChanges(flows: Array<Pick<ConsultationFlow, "id" | "videoSessionId">>) {
  const videoSessionIds = new Map(flows.map((flow) => [String(flow.id), flow.videoSessionId]));
  const changes = await DepressionStatusChange.findAll({
    where: { flowId: { [Op.in]: flows.map((flow) => flow.id) } },
    include: [{ model: User, as: "professional", attributes: ["fullName", "role"] }],
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"]
    ]
  });
  return changes.map((change) => {
    const professional = (change as DepressionStatusChange & { professional?: User }).professional;
    return {
      id: change.id,
      videoSessionId: videoSessionIds.get(String(change.flowId)) ?? null,
      from: change.fromStatus,
      to: change.toStatus,
      note: change.note,
      changedAt: change.createdAt,
      changedBy: professional ? { fullName: professional.fullName, role: professional.role } : null
    };
  });
}

// Riwayat tes (profesional dan pasien): perubahan status depresi semua tes pasien.
export async function listDepressionStatusChanges(patientId: string) {
  return listStatusChanges(await ConsultationFlow.findAll({ where: { patientId }, attributes: ["id", "videoSessionId"] }));
}
