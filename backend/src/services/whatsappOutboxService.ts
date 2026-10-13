import { HttpError } from "../errors/httpError.js";
import { ConsultationFlow, User, WhatsappOutbox } from "../models/index.js";
import { parentMessage } from "./consultationFlowService.js";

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
    return { id: row.id, to: row.toNumber, body: parentMessage(flow.patient?.fullName ?? "mahasiswa", flow.track, row.flowStatus) };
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
