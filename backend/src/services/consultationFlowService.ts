import { Op, type Transaction } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import {
  Assignment,
  ConsultationFlow,
  Notification,
  PatientProfile,
  User,
  WhatsappOutbox,
  sequelize,
  type ConsultationStatus,
  type ConsultationTrack
} from "../models/index.js";
import { writeAudit } from "./auditService.js";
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

// Isi pesan menyebut tahap, tanpa skor atau label hasil skrining.
export function parentMessage(patientName: string, track: ConsultationTrack, status: ConsultationStatus): string {
  const steps = consultationSteps[track];
  const index = currentStepIndex(track, status);
  const stage = status === "completed" ? "telah *selesai*" : `saat ini berada pada tahap *${steps[index]}* (tahap ${index + 1} dari ${steps.length})`;
  return (
    `Yth. Bapak/Ibu, kami informasikan bahwa pendampingan ananda ${patientName} di aplikasi Kalbu ${stage}. ` +
    "Pesan ini bersifat rahasia dan dikirim otomatis, mohon tidak dibalas."
  );
}

export function presentConsultation(flow: ConsultationFlow) {
  return {
    id: flow.id,
    track: flow.track,
    status: flow.status,
    steps: stepStates(flow),
    recommendedAt: flow.recommendedAt ?? null,
    externalPsychologistRecommendedAt: flow.externalPsychologistRecommendedAt ?? null,
    psychiatristRecommendedAt: flow.psychiatristRecommendedAt ?? null,
    completedAt: flow.completedAt ?? null,
    updatedAt: flow.updatedAt
  };
}

async function enqueueParentMessage(flow: ConsultationFlow, transaction: Transaction) {
  const profile = await PatientProfile.findOne({ where: { userId: flow.patientId }, attributes: ["parentWhatsapp"], transaction });
  // Akun lama tanpa nomor orang tua: alur tetap berjalan, hanya WhatsApp yang tidak dikirim.
  if (!profile?.parentWhatsapp) return;
  await WhatsappOutbox.create({ flowId: flow.id, toNumber: profile.parentWhatsapp, flowStatus: flow.status }, { transaction });
}

async function notifyPatient(flow: ConsultationFlow, transaction: Transaction) {
  await Notification.create(
    { userId: String(flow.patientId), type: "consultation.updated", payload: { flowId: flow.id, reportId: flow.reportId, videoSessionId: flow.videoSessionId, status: flow.status } },
    { transaction }
  );
}

// Dipanggil di dalam transaksi penyimpanan laporan (DASS-21 atau video) agar setiap laporan baru selalu punya alur.
export async function createFlow(
  source: { reportId: number } | { videoSessionId: number },
  patientId: number,
  track: ConsultationTrack,
  transaction: Transaction
) {
  const flow = await ConsultationFlow.create({ ...source, patientId, track }, { transaction });
  await enqueueParentMessage(flow, transaction);
  await notifyPatient(flow, transaction);
  return flow;
}

// Pasien selalu ditugaskan ke dosen dulu; kegagalan penugasan tidak membatalkan alur.
export async function assignLecturerForFlow(flow: ConsultationFlow, label: string) {
  await writeAudit({ actorUserId: null, action: "consultation.started", targetType: "consultation_flow", targetId: String(flow.id), metadata: { track: flow.track } });
  const source = flow.videoSessionId ? "rekaman video" : "hasil DASS-21";
  await autoAssignByRole(String(flow.patientId), "lecturer", `Otomatis dari ${source}: ${label}`);
}

export async function listFlowsBySource(key: "reportId" | "videoSessionId", ids: Array<string | number>) {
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

// Update bersyarat pada status lama: dua aksi bersamaan tidak bisa sama-sama berhasil.
async function transition(flow: ConsultationFlow, from: ConsultationStatus, changes: Partial<ConsultationFlow>) {
  await sequelize.transaction(async (transaction) => {
    const [updated] = await ConsultationFlow.update(changes, { where: { id: flow.id, status: from }, transaction });
    if (updated === 0) throw new HttpError(409, "CONSULTATION_STATUS_CHANGED", "Consultation status has already changed");
    await flow.reload({ transaction });
    await enqueueParentMessage(flow, transaction);
    await notifyPatient(flow, transaction);
  });
  return flow;
}

type ReferralRole = "psychologist" | "external_psychologist" | "psychiatrist";
type Referral = {
  referrer: string;
  from: ConsultationStatus;
  to: ConsultationStatus;
  reason: string;
  mark: (by: number, at: Date) => Partial<ConsultationFlow>;
};

// Rujukan berjenjang dosen -> psikolog internal -> psikolog -> psikiater; tiap tahap hanya dirujuk oleh profesional tahap sebelumnya.
const referrals: Record<ReferralRole, Referral> = {
  psychologist: {
    referrer: "lecturer",
    from: "with_lecturer",
    to: "with_psychologist",
    reason: "Rekomendasi dosen pendamping",
    mark: (by, at) => ({ recommendedBy: by, recommendedAt: at })
  },
  external_psychologist: {
    referrer: "psychologist",
    from: "with_psychologist",
    to: "with_external_psychologist",
    reason: "Rekomendasi psikolog internal",
    mark: (by, at) => ({ externalPsychologistRecommendedBy: by, externalPsychologistRecommendedAt: at })
  },
  psychiatrist: {
    referrer: "external_psychologist",
    from: "with_external_psychologist",
    to: "with_psychiatrist",
    reason: "Rekomendasi psikolog pendamping",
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

async function refer(professional: Professional, flowId: string, role: ReferralRole) {
  const referral = referrals[role];
  if (professional.role !== referral.referrer) throw new HttpError(403, "FORBIDDEN", `Your role cannot recommend a ${role.replace("_", " ")}`);
  const flow = await requireFlowForProfessional(professional, flowId);
  if (flow.track !== "lecturer_then_psychologist") {
    throw new HttpError(409, "RECOMMENDATION_NOT_ALLOWED", "This screening result does not require a referral");
  }
  if (flow.status !== referral.from) throw new HttpError(409, "CONSULTATION_STATUS_CHANGED", "Consultation status has already changed");

  await assignNextStage(flow.patientId, role, referral.reason);
  await transition(flow, referral.from, { status: referral.to, ...referral.mark(Number(professional.id), new Date()) });
  await writeAudit({ actorUserId: professional.id, action: `consultation.${role}_recommended`, targetType: "consultation_flow", targetId: String(flow.id) });
  return presentConsultation(flow);
}

export function recommendPsychologist(professional: Professional, flowId: string) {
  return refer(professional, flowId, "psychologist");
}

export function recommendExternalPsychologist(professional: Professional, flowId: string) {
  return refer(professional, flowId, "external_psychologist");
}

export function recommendPsychiatrist(professional: Professional, flowId: string) {
  return refer(professional, flowId, "psychiatrist");
}

export async function completeConsultation(professional: Professional, flowId: string) {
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
  await transition(flow, from, { status: "completed", completedBy: Number(professional.id), completedAt: new Date() });
  await writeAudit({ actorUserId: professional.id, action: "consultation.completed", targetType: "consultation_flow", targetId: String(flow.id) });
  return presentConsultation(flow);
}
