import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import {
  completeConsultationController,
  createFollowUpController,
  listMyPatientsController,
  patientRecordController,
  patientReportController,
  patientVideoReportController,
  patientVideoMediaController,
  recommendExternalPsychologistController,
  recommendPsychiatristController,
  recommendPsychologistController,
  updateDepressionStatusController,
  updateFollowUpController
} from "../controllers/careController.js";

// Profesional: setiap akses data pasien diperiksa terhadap penugasan aktif di service. Admin: membaca semua pasien (keputusan 2026-10-28).
export const careRoutes = Router();
careRoutes.use(authenticate, authorize(["lecturer", "psychologist", "external_psychologist", "psychiatrist", "admin"]));
careRoutes.get("/patients", asyncHandler(listMyPatientsController));
careRoutes.get("/patients/:patientId", asyncHandler(patientRecordController));
careRoutes.get("/patients/:patientId/reports/:reportId", asyncHandler(patientReportController));
careRoutes.get("/patients/:patientId/videos/:sessionId", asyncHandler(patientVideoReportController));
careRoutes.get("/videos/:sessionId/media", asyncHandler(patientVideoMediaController));
// Admin hanya membaca: route setelah baris ini (catatan, rujukan, status) khusus profesional.
careRoutes.use(authorize(["lecturer", "psychologist", "external_psychologist", "psychiatrist"]));
careRoutes.post("/reports/:reportId/follow-ups", asyncHandler(createFollowUpController));
careRoutes.put("/follow-ups/:followUpId", asyncHandler(updateFollowUpController));
careRoutes.post("/consultations/:flowId/recommend-psychologist", asyncHandler(recommendPsychologistController));
careRoutes.post("/consultations/:flowId/recommend-external-psychologist", asyncHandler(recommendExternalPsychologistController));
careRoutes.post("/consultations/:flowId/recommend-psychiatrist", asyncHandler(recommendPsychiatristController));
careRoutes.post("/consultations/:flowId/complete", asyncHandler(completeConsultationController));
careRoutes.patch("/consultations/:flowId/depression-status", asyncHandler(updateDepressionStatusController));
