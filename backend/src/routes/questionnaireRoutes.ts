import { Router } from "express";
import {
  activeQuestionnaire,
  consentQuestionnaire,
  createSession,
  myReportDetail,
  myReports,
  mySessions,
  submitSession
} from "../controllers/questionnaireController.js";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const questionnaireRoutes = Router();

questionnaireRoutes.get("/active", authenticate, asyncHandler(activeQuestionnaire));
questionnaireRoutes.post("/consent", authenticate, asyncHandler(consentQuestionnaire));
questionnaireRoutes.post("/sessions", authenticate, asyncHandler(createSession));
questionnaireRoutes.get("/sessions", authenticate, asyncHandler(mySessions));
questionnaireRoutes.post("/sessions/:sessionId/submit", authenticate, asyncHandler(submitSession));
questionnaireRoutes.get("/reports", authenticate, asyncHandler(myReports));
questionnaireRoutes.get("/reports/:reportId", authenticate, asyncHandler(myReportDetail));
