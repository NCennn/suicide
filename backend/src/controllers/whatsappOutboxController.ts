import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";
import { requireId } from "../validators/collaborationValidators.js";
import { listPendingMessages, outboxReportPdf, recordDeliveryResult } from "../services/whatsappOutboxService.js";

export async function pendingMessagesController(req: Request, res: Response) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
  res.json(ok({ messages: await listPendingMessages(limit) }));
}

export async function deliveryResultController(req: Request, res: Response) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.sent !== "boolean") throw new HttpError(400, "VALIDATION_ERROR", "sent must be a boolean");
  if (body.error !== undefined && typeof body.error !== "string") throw new HttpError(400, "VALIDATION_ERROR", "error must be text");
  const result = await recordDeliveryResult(requireId(req.params.messageId, "messageId"), { sent: body.sent, error: body.error as string | undefined });
  res.json(ok({ message: result }));
}

export async function reportPdfController(req: Request, res: Response) {
  const pdf = await outboxReportPdf(requireId(req.params.messageId, "messageId"));
  res.type("application/pdf").send(pdf);
}
