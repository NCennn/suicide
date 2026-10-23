import PDFDocument from "pdfkit";
import { HttpError } from "../errors/httpError.js";
import { ConsultationFlow, User, WhatsappOutbox, type ConsultationStatus, type ConsultationTrack, type DepressionStatus } from "../models/index.js";
import { consultationSteps, currentStepIndex, whatsappMessage } from "./consultationFlowService.js";
import { depressionClasses } from "./questionnaireInterpretation.js";

export const maxDeliveryAttempts = 5;

type FlowWithPatient = ConsultationFlow & { patient?: User };

// Pesan yang menunggu dikirim worker. Isi pesan disusun di sini, bukan disimpan di database.
export async function listPendingMessages(limit: number) {
  const rows = await WhatsappOutbox.findAll({
    where: { status: "pending" },
    include: [{ model: ConsultationFlow, attributes: ["track"], include: [{ model: User, as: "patient", attributes: ["fullName"] }] }],
    order: [["id", "ASC"]],
    limit
  });
  return rows.map((row) => {
    const flow = (row as WhatsappOutbox & { ConsultationFlow?: FlowWithPatient }).ConsultationFlow;
    if (!flow) throw new HttpError(500, "OUTBOX_FLOW_MISSING", "Outbox message has no consultation flow");
    return {
      id: row.id,
      to: row.toNumber,
      withReport: row.withReport,
      body: whatsappMessage(flow.patient?.fullName ?? "mahasiswa", flow.track, row.flowStatus, row.depressionStatus ?? null, row.recipient)
    };
  });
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
export function reportSummary(patientName: string, track: ConsultationTrack, status: ConsultationStatus, depressionStatus: DepressionStatus | null, testedAt: Date) {
  const steps = consultationSteps[track];
  const index = currentStepIndex(track, status);
  return [
    ["Nama mahasiswa", patientName],
    // shortcut: tanggal ditulis dalam WIB; ganti bila kampus di zona waktu lain.
    ["Tanggal tes", testedAt.toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })],
    ["Status hasil skrining", depressionStatus ? `${depressionClasses[depressionStatus].label} (skrining awal, bukan diagnosis)` : "-"],
    ["Tahap pendampingan", `${steps[index]} (tahap ${index + 1} dari ${steps.length})`]
  ] as const;
}

// Dibuat ulang setiap diminta worker, tidak disimpan; hanya untuk pesan setelah tes yang belum terkirim.
export async function outboxReportPdf(id: string): Promise<Buffer> {
  const row = await WhatsappOutbox.findByPk(id, {
    include: [{ model: ConsultationFlow, attributes: ["track", "createdAt"], include: [{ model: User, as: "patient", attributes: ["fullName"] }] }]
  });
  const flow = (row as (WhatsappOutbox & { ConsultationFlow?: FlowWithPatient }) | null)?.ConsultationFlow;
  if (!row?.withReport || row.status !== "pending" || !flow) throw new HttpError(404, "OUTBOX_REPORT_NOT_FOUND", "Outbox report not found");
  const rows = reportSummary(flow.patient?.fullName ?? "mahasiswa", flow.track, row.flowStatus, row.depressionStatus ?? null, flow.createdAt);

  // shortcut: font standar Helvetica (WinAnsi) - huruf di luar Latin-1 pada nama tampil salah; sematkan font TTF bila perlu.
  const doc = new PDFDocument({ size: "A4", margin: 56, info: { Title: "Ringkasan Hasil Tes Kalbu" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc.font("Helvetica-Bold").fontSize(18).text("Ringkasan Hasil Tes Kalbu").moveDown();
  for (const [label, value] of rows) doc.font("Helvetica-Bold").fontSize(11).text(label).font("Helvetica").text(value).moveDown(0.6);
  doc
    .moveDown()
    .fontSize(9)
    .fillColor("#555555")
    .text("Dokumen ini bersifat rahasia dan dikirim otomatis oleh aplikasi Kalbu. Hasil skrining awal bukan diagnosis; tindak lanjut dilakukan bersama dosen dan tenaga profesional.");
  doc.end();
  return done;
}
