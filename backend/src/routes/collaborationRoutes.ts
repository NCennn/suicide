import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import {
  assignLecturerController,
  closeAssignmentController,
  createAssignmentController,
  createMediaMessageController,
  createMessageController,
  listAssignmentsController,
  listCompanionsController,
  listContactsController,
  listConversationsController,
  listMessagesController,
  listNotificationsController,
  markNotificationsReadController,
  messageMediaController,
  startConversationController,
  startParentChatController
} from "../controllers/collaborationController.js";

export const collaborationRoutes = Router();
collaborationRoutes.use(authenticate);
collaborationRoutes.get("/assignments", asyncHandler(listAssignmentsController));
collaborationRoutes.post("/assignments", asyncHandler(createAssignmentController));
collaborationRoutes.patch("/assignments/:assignmentId/close", asyncHandler(closeAssignmentController));
// Nomor HP dosen bisa ditebak: dibatasi per akun, bukan per IP, karena mahasiswa satu kampus sering berbagi IP.
const lecturerLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => String(req.user?.id) });
collaborationRoutes.post("/lecturer", lecturerLimiter, asyncHandler(assignLecturerController));
collaborationRoutes.get("/companions", asyncHandler(listCompanionsController));
collaborationRoutes.post("/parent-chat", asyncHandler(startParentChatController));
collaborationRoutes.get("/contacts", asyncHandler(listContactsController));
collaborationRoutes.get("/conversations", asyncHandler(listConversationsController));
collaborationRoutes.post("/conversations", asyncHandler(startConversationController));
collaborationRoutes.get("/conversations/:conversationId/messages", asyncHandler(listMessagesController));
collaborationRoutes.post("/conversations/:conversationId/messages", asyncHandler(createMessageController));
collaborationRoutes.post("/conversations/:conversationId/messages/media", asyncHandler(createMediaMessageController));
collaborationRoutes.get("/conversations/:conversationId/messages/:messageId/media", asyncHandler(messageMediaController));
collaborationRoutes.get("/notifications", asyncHandler(listNotificationsController));
collaborationRoutes.post("/notifications/read", asyncHandler(markNotificationsReadController));
