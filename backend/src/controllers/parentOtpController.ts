import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { parseWhatsappNumber } from "../validators/profileValidators.js";
import { requireId } from "../validators/collaborationValidators.js";
import { ok } from "../utils/apiResponse.js";
import { pendingParentOtps, recordParentOtpDelivery, requestParentOtp, verifyParentOtp } from "../services/parentOtpService.js";

export function parentPhone(body: unknown): string {
  return parseWhatsappNumber((body as Record<string, unknown> | null)?.phone, "phone");
}
export async function requestParentOtpController(req: Request, res: Response) {
  res.set("Cache-Control", "no-store").json(ok(await requestParentOtp(parentPhone(req.body))));
}
export async function verifyParentOtpController(req: Request, res: Response) {
  const phone = parentPhone(req.body);
  const code = req.body?.code;
  if (typeof code !== "string" || code.length !== 6 || !/^\d{6}$/.test(code)) throw new HttpError(400, "VALIDATION_ERROR", "Kode OTP harus terdiri dari 6 digit");
  res.set("Cache-Control", "no-store").json(ok(await verifyParentOtp(phone, code)));
}
export async function pendingParentOtpsController(_req: Request, res: Response) {
  res.set("Cache-Control", "no-store").json(ok({ messages: await pendingParentOtps() }));
}
export async function parentOtpDeliveryController(req: Request, res: Response) {
  const { generation, sent } = req.body ?? {};
  if (typeof generation !== "string" || !/^[a-f0-9]{64}$/.test(generation) || typeof sent !== "boolean") throw new HttpError(400, "VALIDATION_ERROR", "Invalid delivery result");
  await recordParentOtpDelivery(Number(requireId(req.params.messageId, "messageId")), generation, sent);
  res.json(ok({ success: true }));
}
