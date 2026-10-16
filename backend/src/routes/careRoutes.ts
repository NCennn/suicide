import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import {
  completeConsultationController,
  createFollowUpController,
  listMyPatientsController,
  patientRecordController,
  recommendPsychiatristController,
  recommendPsychologistController,
  updateFollowUpController
} from "../controllers/careController.js";

// Hanya profesional; setiap akses data pasien diperiksa terhadap penugasan aktif di service.
export const careRoutes = Router();
careRoutes.use(authenticate, authorize(["lecturer", "psychologist", "psychiatrist"]));
careRoutes.get("/patients", asyncHandler(listMyPatientsController));
careRoutes.get("/patients/:patientId", asyncHandler(patientRecordController));
careRoutes.post("/reports/:reportId/follow-ups", asyncHandler(createFollowUpController));
careRoutes.put("/follow-ups/:followUpId", asyncHandler(updateFollowUpController));
careRoutes.post("/consultations/:flowId/recommend-psychologist", asyncHandler(recommendPsychologistController));
careRoutes.post("/consultations/:flowId/recommend-psychiatrist", asyncHandler(recommendPsychiatristController));
careRoutes.post("/consultations/:flowId/complete", asyncHandler(completeConsultationController));
