import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { consentVideo, createVideoSession, myVideoMedia, myVideoReports, myVideoSession, myVideoSessions, prepareVideoScreening, recordVideo, screenVideo, submitVideoPhq9Controller, uploadVideoChunk, uploadVideoMedia } from "../controllers/videoController.js";

export const videoRoutes = Router();

videoRoutes.use(authenticate);
videoRoutes.post("/consent", asyncHandler(consentVideo));
videoRoutes.post("/sessions", asyncHandler(createVideoSession));
videoRoutes.get("/sessions", asyncHandler(myVideoSessions));
videoRoutes.get("/reports", asyncHandler(myVideoReports));
videoRoutes.get("/sessions/:sessionId", asyncHandler(myVideoSession));
videoRoutes.get("/sessions/:sessionId/media", asyncHandler(myVideoMedia));
videoRoutes.put(
  "/sessions/:sessionId/media",
  asyncHandler(uploadVideoMedia)
);
videoRoutes.post("/sessions/:sessionId/media/chunks", asyncHandler(uploadVideoChunk));
videoRoutes.patch("/sessions/:sessionId/recorded", asyncHandler(recordVideo));
videoRoutes.post("/sessions/:sessionId/phq9", asyncHandler(submitVideoPhq9Controller));
videoRoutes.post("/sessions/:sessionId/screening", asyncHandler(screenVideo));
videoRoutes.post("/sessions/:sessionId/screening/features", asyncHandler(prepareVideoScreening));
