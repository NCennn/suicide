import type { Request, Response } from "express";
import { validateParentPhone, validateParentOtp } from "../validators/authValidators.js";
import { requestParentOtp, verifyParentOtp, pendingParentOtps, parentOtpDelivery } from "../services/parentLoginService.js";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";

export async function requestOtp(req: Request, res: Response) {
  res.set("Cache-Control", "no-store");
  res.json(ok(await requestParentOtp(validateParentPhone(req.body).phone)));
}
export async function verifyOtp(req: Request, res: Response) {
  const { challengeId, code } = validateParentOtp(req.body);
  res.set("Cache-Control", "no-store");
  res.json(ok(await verifyParentOtp(challengeId, code)));
}
export async function pendingOtps(_req: Request, res: Response) {
  res.set("Cache-Control", "no-store");
  res.json(ok({ messages: await pendingParentOtps() }));
}
export async function otpDelivery(req: Request, res: Response) {
  if (typeof req.body?.sent !== "boolean") throw new HttpError(400, "VALIDATION_ERROR", "sent must be a boolean");
  const { challengeId } = validateParentOtp({ challengeId: req.params.challengeId, code: "000000" });
  await parentOtpDelivery(challengeId, req.body.sent);
  res.json(ok({ success: true }));
}
