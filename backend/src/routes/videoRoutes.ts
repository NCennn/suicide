import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { consentVideo, createVideoSession, myVideoSessions, recordVideo, uploadVideoMedia } from "../controllers/videoController.js";

export const videoRoutes = Router();

videoRoutes.use(authenticate);
videoRoutes.post("/consent", asyncHandler(consentVideo));
videoRoutes.post("/sessions", asyncHandler(createVideoSession));
videoRoutes.get("/sessions", asyncHandler(myVideoSessions));
videoRoutes.put(
  "/sessions/:sessionId/media",
  asyncHandler(uploadVideoMedia)
);
videoRoutes.patch("/sessions/:sessionId/recorded", asyncHandler(recordVideo));
