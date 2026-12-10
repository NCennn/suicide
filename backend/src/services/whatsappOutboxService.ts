import PDFDocument from "pdfkit";
import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import {
  ConversationMember,
  Message,
  PatientProfile,
  User,
  VideoSession,
  WhatsappOutbox,
  depressionClasses,
  type DepressionStatus,
  type WhatsappOutboxKind
} from "../models/index.js";
import { whatsappMessage } from "./screeningWhatsappService.js";
import { fullReportConsentPolicies, getVideoSessionForPatient } from "./videoService.js";

export const maxDeliveryAttempts = 5;

type SessionWithPatient = VideoSession & { User?: User };

async function consentPolicy(session: VideoSession | undefined) {
  return session?.consentPolicyVersion ?? "";
}

// Pesan ke profesional tanpa nama pasien dan isi chat (WhatsApp di luar aplikasi); cukup ajakan membuka Lenntera.
export function professionalMessage(kind: WhatsappOutboxKind) {
  const news = kind === "new_patient" ? "Anda mendapat pasien baru untuk didampingi" : "ada pesan chat yang belum Anda baca lebih dari 1 jam";
  return `Yth. Bapak/Ibu, ${news} di aplikasi Lenntera. Silakan masuk ke aplikasi untuk melihatnya. Pesan ini dikirim otomatis, mohon tidak dibalas.`;
}

const unreadReminderMs = 60 * 60 * 1000;
const sweepIntervalMs = 5 * 60 * 1000;
let lastSweepAt = 0;

export async function enqueueUnreadReminders(now = new Date()) {
  if (now.getTime() - lastSweepAt < sweepIntervalMs) return 0;
  lastSweepAt = now.getTime();
  const cutoff = new Date(now.getTime() - unreadReminderMs);
  const members = await ConversationMember.findAll({
    attributes: ["userId", "conversationId", "joinedAt", "lastReadAt"],
    include: [{ model: User, attributes: ["whatsapp"], where: { role: { [Op.in]: ["lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"] }, status: "active", whatsapp: { [Op.ne]: null } } }]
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

export async function listPendingMessages(limit: number) {
  const rows = await WhatsappOutbox.findAll({
    where: { status: "pending" },
    include: [
      { model: VideoSession, attributes: ["id", "userId", "consentPolicyVersion"], include: [{ model: User, attributes: ["fullName"] }] }
    ],
    order: [["id", "ASC"]],
    limit
  });
  return Promise.all(
    rows.map(async (row) => {
      if (row.recipient === "professional") return { id: row.id, to: row.toNumber, withReport: false, fullReport: false, body: professionalMessage(row.kind) };
      const session = (row as WhatsappOutbox & { VideoSession?: SessionWithPatient }).VideoSession;
      if (!session) throw new HttpError(500, "OUTBOX_SESSION_MISSING", "Outbox message has no video session");
      return {
        id: row.id,
        to: row.toNumber,
        withReport: row.withReport,
        fullReport: row.withReport && fullReportConsentPolicies.includes(await consentPolicy(session)),
        body: whatsappMessage(session.User?.fullName ?? "pasien", row.depressionStatus ?? null, row.recipient)
      };
    })
  );
}

export type DeliveryResult = { sent: boolean; error?: string };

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

export function reportSummary(
  patientName: string,
  depressionStatus: DepressionStatus | null,
  testedAt: Date
) {
  return [
    ["Nama pasien", patientName],
    ["Tanggal tes", testedAt.toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })],
    ["Status hasil skrining", depressionStatus ? `${depressionClasses[depressionStatus].label} (skrining awal, bukan diagnosis)` : "-"]
  ] as const;
}

export async function outboxReportPdf(id: string): Promise<Buffer> {
  const row = await WhatsappOutbox.findByPk(id, {
    include: [{ model: VideoSession, attributes: ["id", "recordedAt", "createdAt"], include: [{ model: User, attributes: ["fullName"] }] }]
  });
  const session = (row as (WhatsappOutbox & { VideoSession?: SessionWithPatient }) | null)?.VideoSession;
  if (!row?.withReport || row.status !== "pending" || !session) throw new HttpError(404, "OUTBOX_REPORT_NOT_FOUND", "Outbox report not found");
  const rows = reportSummary(session.User?.fullName ?? "pasien", row.depressionStatus ?? null, session.recordedAt ?? session.createdAt);

  const doc = new PDFDocument({ size: "A4", margin: 56, info: { Title: "Laporan Hasil Tes Lenntera" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  doc.fillColor("#34452E").font("Helvetica-Bold").fontSize(18).text("Lenntera", left, 56);
  doc.fillColor("#5D5D5D").font("Helvetica").fontSize(9).text("Skrining awal kesehatan mental mahasiswa", left, 80);
  doc.strokeColor("#293824").lineWidth(3).moveTo(left, 104).lineTo(right, 104).stroke();
  doc.lineWidth(0.75).moveTo(left, 107.5).lineTo(right, 107.5).stroke();
  doc.fillColor("#262626").font("Helvetica-Bold").fontSize(18).text("Laporan Hasil Tes", left, 128);
  doc.fillColor("#5D5D5D").font("Helvetica").fontSize(10).text("Status hasil skrining (tanpa skor)").moveDown(1.5);
  for (const [label, value] of rows) doc.fillColor("#262626").font("Helvetica-Bold").fontSize(11).text(label).font("Helvetica").text(value).moveDown(0.6);
  doc
    .moveDown()
    .fontSize(9)
    .fillColor("#5D5D5D")
    .text("Dokumen ini bersifat rahasia dan dikirim otomatis oleh aplikasi Lenntera. Hasil skrining awal bukan diagnosis; tindak lanjut dilakukan bersama dosen dan tenaga profesional.");
  doc.end();
  return done;
}

export async function outboxReportData(id: string) {
  const row = await WhatsappOutbox.findByPk(id, { include: [{ model: VideoSession, attributes: ["id", "userId", "consentPolicyVersion"] }] });
  const sessionInfo = (row as (WhatsappOutbox & { VideoSession?: VideoSession }) | null)?.VideoSession;
  const policy = await consentPolicy(sessionInfo);
  if (!row?.withReport || row.status !== "pending" || !sessionInfo || !fullReportConsentPolicies.includes(policy)) {
    throw new HttpError(404, "OUTBOX_REPORT_NOT_FOUND", "Outbox report not found");
  }
  const patientId = String(sessionInfo.userId);
  const review = Boolean(row.statusChangeId);
  const [session, user, profile] = await Promise.all([
    getVideoSessionForPatient(patientId, String(sessionInfo.id)),
    User.findByPk(patientId, { attributes: ["fullName", "email"] }),
    PatientProfile.findOne({ where: { userId: patientId }, attributes: ["age", "activity", "sex", "phone"] })
  ]);
  const change = session.statusChanges.find((item) => item.id === row.statusChangeId) ?? null;
  if (review && !change) throw new HttpError(404, "OUTBOX_REPORT_NOT_FOUND", "Outbox report not found");
  return {
    session: {
      id: session.id,
      recordedAt: session.recordedAt,
      depressionStatus: session.depressionStatus,
      screeningReport: {
        results: ((session.screeningReport as { results?: Array<{ model: string; prediction: string }> } | null)?.results ?? []).map(({ model, prediction }) => ({
          model,
          prediction
        }))
      }
    },
    patient: {
      fullName: user?.fullName ?? "",
      email: user?.email ?? "",
      age: profile?.age ?? null,
      activity: profile?.activity ?? null,
      sex: profile?.sex ?? null,
      phone: profile?.phone ?? null
    },
    statusChange: change
  };
}
