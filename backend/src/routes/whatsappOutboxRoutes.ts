import { createHash, timingSafeEqual } from "node:crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { deliveryResultController, pendingMessagesController, reportDataController, reportPdfController } from "../controllers/whatsappOutboxController.js";
import { parentOtpDeliveryController, pendingParentOtpsController } from "../controllers/parentOtpController.js";

const digest = (value: string) => createHash("sha256").update(value).digest();

// Hanya untuk worker WhatsApp (token bersama), bukan untuk pengguna. Tanpa token di env, endpoint tidak ada.
function requireWorkerToken(req: Request, _res: Response, next: NextFunction) {
  if (!env.whatsappWorkerToken) return next(new HttpError(404, "NOT_FOUND", "Route not found"));
  const header = req.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !timingSafeEqual(digest(token), digest(env.whatsappWorkerToken))) {
    return next(new HttpError(401, "UNAUTHENTICATED", "Worker token is invalid"));
  }
  next();
}

export const whatsappOutboxRoutes = Router();
whatsappOutboxRoutes.use(requireWorkerToken);
whatsappOutboxRoutes.get("/parent-otp/pending", asyncHandler(pendingParentOtpsController));
whatsappOutboxRoutes.post("/parent-otp/:messageId/result", asyncHandler(parentOtpDeliveryController));
whatsappOutboxRoutes.get("/pending", asyncHandler(pendingMessagesController));
whatsappOutboxRoutes.get("/:messageId/report", asyncHandler(reportDataController));
whatsappOutboxRoutes.get("/:messageId/report.pdf", asyncHandler(reportPdfController));
whatsappOutboxRoutes.post("/:messageId/result", asyncHandler(deliveryResultController));
