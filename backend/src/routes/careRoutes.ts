import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import {
  createFollowUpController,
  listMyPatientsController,
  patientRecordController,
  patientVideoMediaController,
  patientVideoReportController,
  updateDepressionStatusController,
  updateFollowUpController
} from "../controllers/careController.js";

// Profesional: setiap akses data pasien diperiksa terhadap penugasan aktif di service. Admin: membaca semua pasien/laporan tanpa penugasan (hanya baca).
const professionals = ["psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"] as const;
export const careRoutes = Router();
careRoutes.use(authenticate, authorize([...professionals, "admin"]));
careRoutes.get("/patients", asyncHandler(listMyPatientsController));
careRoutes.get("/patients/:patientId", asyncHandler(patientRecordController));
careRoutes.get("/patients/:patientId/videos/:sessionId", asyncHandler(patientVideoReportController));
careRoutes.get("/videos/:sessionId/media", asyncHandler(patientVideoMediaController));
careRoutes.use(authorize([...professionals]));
careRoutes.post("/videos/:sessionId/follow-ups", asyncHandler(createFollowUpController));
careRoutes.put("/follow-ups/:followUpId", asyncHandler(updateFollowUpController));
careRoutes.patch("/videos/:sessionId/depression-status", asyncHandler(updateDepressionStatusController));
