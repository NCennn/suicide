import PDFDocument from "pdfkit";
import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import {
  ConsultationFlow,
  ConversationMember,
  Message,
  PatientProfile,
  User,
  VideoSession,
  WhatsappOutbox,
  type ConsultationStatus,
  type ConsultationTrack,
  type DepressionStatus,
  type WhatsappOutboxKind
} from "../models/index.js";
import { consultationSteps, currentProfessional, currentStepIndex, whatsappMessage } from "./consultationFlowService.js";
import { depressionClasses } from "./questionnaireInterpretation.js";
import { getActiveQuestionnaire, getQuestionnaireReportForPatient } from "./questionnaireService.js";
import { fullReportConsentPolicies, getVideoSessionForPatient } from "./videoService.js";

export const maxDeliveryAttempts = 5;

type FlowWithPatient = ConsultationFlow & { patient?: User };

// Profesional pendamping pada tahap pesan (sama dengan baris "Konsultasi dengan" di laporan); alur selesai: profesional yang menutupnya.
async function professionalName(flow: ConsultationFlow, status: ConsultationStatus) {
  if (status !== "completed") return (await currentProfessional(flow.patientId, status))?.fullName ?? null;
  const closer = flow.completedBy ? await User.findByPk(flow.completedBy, { attributes: ["fullName"] }) : null;
  return closer?.fullName ?? null;
}

// Consent tes alur ini menentukan isi laporan yang dikirim: v0.5 ke atas membawa laporan yang sama dengan di aplikasi (dicetak worker),
// tes lama tetap PDF ringkasan tanpa skor.
async function consentPolicy(flow: ConsultationFlow) {
  const session = flow.videoSessionId ? await VideoSession.findByPk(flow.videoSessionId, { attributes: ["consentPolicyVersion"] }) : null;
  return session?.consentPolicyVersion ?? "";
}

// Pesan ke profesional tanpa nama pasien dan isi chat (WhatsApp di luar aplikasi); cukup ajakan membuka Kalbu.
export function professionalMessage(kind: WhatsappOutboxKind) {
  const news = kind === "new_patient" ? "Anda mendapat pasien baru untuk didampingi" : "ada pesan chat yang belum Anda baca lebih dari 1 jam";
  return `Yth. Bapak/Ibu, ${news} di aplikasi Kalbu. Silakan masuk ke aplikasi untuk melihatnya. Pesan ini dikirim otomatis, mohon tidak dibalas.`;
}

const unreadReminderMs = 60 * 60 * 1000;
// shortcut: dicek paling sering 5 menit sekali per proses (dipicu polling worker), jadi pengingat bisa terlambat sampai 5 menit;
// pindahkan ke query agregat bila jumlah percakapan profesional sudah ribuan.
const sweepIntervalMs = 5 * 60 * 1000;
let lastSweepAt = 0;

// Satu pengingat per rentetan pesan belum dibaca: dikirim bila pesan tertua yang belum dibaca sudah lebih dari 1 jam dan belum ada
// pengingat untuk percakapan itu sejak pesan tersebut. Setelah dibuka lagi (lastReadAt maju), pesan berikutnya memulai rentetan baru.
export async function enqueueUnreadReminders(now = new Date()) {
  if (now.getTime() - lastSweepAt < sweepIntervalMs) return 0;
  lastSweepAt = now.getTime();
  const cutoff = new Date(now.getTime() - unreadReminderMs);
  // Hanya profesional yang dapat mengisi nomor WhatsApp akun (validasi profil), jadi pasien tidak ikut.
  const members = await ConversationMember.findAll({
    attributes: ["userId", "conversationId", "joinedAt", "lastReadAt"],
    include: [{ model: User, attributes: ["whatsapp"], where: { status: "active", whatsapp: { [Op.ne]: null } } }]
  });
  let queued = 0;
  for (const member of members) {
    const whatsapp = (member as ConversationMember & { User?: User }).User?.whatsapp;
    const oldest = await Message.findOne({
      where: {
        conversationId: member.conversationId,
        senderId: { [Op.ne]: member.userId },
        createdAt: { [Op.gt]: member.lastReadAt ?? member.joinedAt, [Op.lte]: cutoff }
      },
      attributes: ["createdAt"],
      order: [["createdAt", "ASC"]]
    });
    if (!whatsapp || !oldest) continue;
    const reminded = await WhatsappOutbox.count({
      where: { kind: "unread_message", userId: member.userId, conversationId: member.conversationId, createdAt: { [Op.gte]: oldest.createdAt } }
    });
    if (reminded > 0) continue;
    await WhatsappOutbox.create({
      toNumber: whatsapp,
      recipient: "professional",
      kind: "unread_message",
      userId: Number(member.userId),
      conversationId: Number(member.conversationId)
    });
    queued += 1;
  }
  return queued;
}

// Pesan yang menunggu dikirim worker. Isi pesan disusun di sini, bukan disimpan di database.
export async function listPendingMessages(limit: number) {
  const rows = await WhatsappOutbox.findAll({
    where: { status: "pending" },
    include: [
      { model: ConsultationFlow, attributes: ["track", "patientId", "completedBy", "videoSessionId"], include: [{ model: User, as: "patient", attributes: ["fullName"] }] }
    ],
    order: [["id", "ASC"]],
    limit
  });
  return Promise.all(
    rows.map(async (row) => {
      if (row.recipient === "professional") return { id: row.id, to: row.toNumber, withReport: false, fullReport: false, body: professionalMessage(row.kind) };
      const flow = (row as WhatsappOutbox & { ConsultationFlow?: FlowWithPatient }).ConsultationFlow;
      if (!flow || !row.flowStatus) throw new HttpError(500, "OUTBOX_FLOW_MISSING", "Outbox message has no consultation flow");
      const professional = await professionalName(flow, row.flowStatus);
      return {
        id: row.id,
        to: row.toNumber,
        withReport: row.withReport,
        // true: worker mencetak laporan lengkap dari GET /:id/report; false: PDF ringkasan dari GET /:id/report.pdf.
        fullReport: row.withReport && fullReportConsentPolicies.includes(await consentPolicy(flow)),
        body: whatsappMessage(flow.patient?.fullName ?? "mahasiswa", flow.track, row.flowStatus, row.depressionStatus ?? null, row.recipient, professional)
      };
    })
  );
}

export type DeliveryResult = { sent: boolean; error?: string };

// Gagal dicoba ulang pada polling berikutnya, sampai batas percobaan lalu ditandai failed.
export async function recordDeliveryResult(id: string, result: DeliveryResult) {
  const row = await WhatsappOutbox.findByPk(id);
  if (!row) throw new HttpError(404, "OUTBOX_MESSAGE_NOT_FOUND", "Outbox message not found");
  if (row.status !== "pending") return { id: row.id, status: row.status };
  if (result.sent) {
    await row.update({ status: "sent", sentAt: new Date(), lastError: null });
  } else {
    const attempts = row.attempts + 1;
    await row.update({
      attempts,
      status: attempts >= maxDeliveryAttempts ? "failed" : "pending",
      lastError: (result.error ?? "unknown error").slice(0, 255)
    });
  }
  return { id: row.id, status: row.status };
}

// Isi PDF = data yang sama dengan pesan teks (tanpa skor), sesuai keputusan pemilik proyek 2026-10-23.
export function reportSummary(
  patientName: string,
  track: ConsultationTrack,
  status: ConsultationStatus,
  depressionStatus: DepressionStatus | null,
  testedAt: Date,
  professionalName: string | null
) {
  const steps = consultationSteps[track];
  const index = currentStepIndex(track, status);
  return [
    ["Nama mahasiswa", patientName],
    // shortcut: tanggal ditulis dalam WIB; ganti bila kampus di zona waktu lain.
    ["Tanggal tes", testedAt.toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })],
    ["Status hasil skrining", depressionStatus ? `${depressionClasses[depressionStatus].label} (skrining awal, bukan diagnosis)` : "-"],
    ["Tahap pendampingan", `${steps[index]} (tahap ${index + 1} dari ${steps.length})`],
    ["Profesional pendamping", professionalName ?? "Belum ditetapkan"]
  ] as const;
}

// Dibuat ulang setiap diminta worker, tidak disimpan; hanya untuk pesan setelah tes yang belum terkirim.
export async function outboxReportPdf(id: string): Promise<Buffer> {
  const row = await WhatsappOutbox.findByPk(id, {
    include: [{ model: ConsultationFlow, attributes: ["track", "createdAt", "patientId", "completedBy"], include: [{ model: User, as: "patient", attributes: ["fullName"] }] }]
  });
  const flow = (row as (WhatsappOutbox & { ConsultationFlow?: FlowWithPatient }) | null)?.ConsultationFlow;
  if (!row?.withReport || row.status !== "pending" || !flow || !row.flowStatus) throw new HttpError(404, "OUTBOX_REPORT_NOT_FOUND", "Outbox report not found");
  const professional = await professionalName(flow, row.flowStatus);
  const rows = reportSummary(flow.patient?.fullName ?? "mahasiswa", flow.track, row.flowStatus, row.depressionStatus ?? null, flow.createdAt, professional);

  // shortcut: font standar Helvetica (WinAnsi) - huruf di luar Latin-1 pada nama tampil salah; sematkan font TTF bila perlu.
  const doc = new PDFDocument({ size: "A4", margin: 56, info: { Title: "Laporan Hasil Tes Kalbu" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  // Kop seperti laporan di aplikasi (ReportSheet): logo, nama aplikasi, garis tebal lalu tipis; warna dari token Tailwind.
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  doc.roundedRect(left, 56, 32, 32, 6).fill("#9916EF");
  doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(16).text("K", left, 65, { width: 32, align: "center" });
  doc.fillColor("#262626").fontSize(13).text("Cemilan Kalbu", left + 44, 58);
  doc.fillColor("#5D5D5D").font("Helvetica").fontSize(9).text("Skrining awal kesehatan mental mahasiswa", left + 44, 76);
  doc.strokeColor("#621093").lineWidth(3).moveTo(left, 104).lineTo(right, 104).stroke();
  doc.lineWidth(0.75).moveTo(left, 107.5).lineTo(right, 107.5).stroke();
  doc.fillColor("#262626").font("Helvetica-Bold").fontSize(18).text("Laporan Hasil Tes", left, 128);
  doc.fillColor("#5D5D5D").font("Helvetica").fontSize(10).text("Status hasil skrining dan tahap pendampingan (tanpa skor)").moveDown(1.5);
  for (const [label, value] of rows) doc.fillColor("#262626").font("Helvetica-Bold").fontSize(11).text(label).font("Helvetica").text(value).moveDown(0.6);
  doc
    .moveDown()
    .fontSize(9)
    .fillColor("#5D5D5D")
    .text("Dokumen ini bersifat rahasia dan dikirim otomatis oleh aplikasi Kalbu. Hasil skrining awal bukan diagnosis; tindak lanjut dilakukan bersama dosen dan tenaga profesional.");
  doc.end();
  return done;
}

// Data laporan untuk dicetak worker dari halaman laporan aplikasi (/laporan/whatsapp); hanya untuk pesan setelah tes atau perubahan
// status depresi yang belum terkirim. Daftar putih: hasil yang dilihat pasien, tanpa transkrip, ekspresi, hasil model video, dan media.
// Pesan perubahan status membawa laporan peninjauan perubahan itu beserta catatan profesional (Docs/06 keputusan P–R), tanpa data DASS-21.
export async function outboxReportData(id: string) {
  const row = await WhatsappOutbox.findByPk(id, { include: [{ model: ConsultationFlow, attributes: ["patientId", "reportId", "videoSessionId"] }] });
  const flow = (row as (WhatsappOutbox & { ConsultationFlow?: ConsultationFlow }) | null)?.ConsultationFlow;
  const policy = flow ? await consentPolicy(flow) : "";
  if (!row?.withReport || row.status !== "pending" || !flow?.reportId || !flow.videoSessionId || !fullReportConsentPolicies.includes(policy)) {
    throw new HttpError(404, "OUTBOX_REPORT_NOT_FOUND", "Outbox report not found");
  }
  const patientId = String(flow.patientId);
  const review = Boolean(row.statusChangeId);
  const [session, report, questionnaire, user, profile] = await Promise.all([
    getVideoSessionForPatient(patientId, String(flow.videoSessionId)),
    review ? null : getQuestionnaireReportForPatient(null, patientId, String(flow.reportId)),
    review ? null : getActiveQuestionnaire(),
    User.findByPk(patientId, { attributes: ["fullName", "email"] }),
    PatientProfile.findOne({ where: { userId: patientId }, attributes: ["studentId", "university", "sex", "phone"] })
  ]);
  const change = session.statusChanges.find((item) => item.id === row.statusChangeId) ?? null;
  if (review && !change) throw new HttpError(404, "OUTBOX_REPORT_NOT_FOUND", "Outbox report not found");
  return {
    session: {
      id: session.id,
      recordedAt: session.recordedAt,
      consultation: session.consultation,
      reportId: session.reportId
    },
    report,
    // Untuk pita kategori skor (reportBands di frontend).
    questionnaire: questionnaire && { scoringVersion: questionnaire.scoringVersion, scoringConfig: questionnaire.scoringConfig },
    patient: {
      fullName: user?.fullName ?? "",
      email: user?.email ?? "",
      studentId: profile?.studentId ?? null,
      university: profile?.university ?? null,
      sex: profile?.sex ?? null,
      phone: profile?.phone ?? null
    },
    statusChange: change
  };
}
