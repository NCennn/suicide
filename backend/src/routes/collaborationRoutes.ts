import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import {
  closeAssignmentController,
  createAssignmentController,
  createMessageController,
  listAssignmentsController,
  listContactsController,
  listConversationsController,
  listMessagesController,
  listNotificationsController,
  markNotificationsReadController,
  startConversationController
} from "../controllers/collaborationController.js";

export const collaborationRoutes = Router();
collaborationRoutes.use(authenticate);
collaborationRoutes.get("/assignments", asyncHandler(listAssignmentsController));
collaborationRoutes.post("/assignments", asyncHandler(createAssignmentController));
collaborationRoutes.patch("/assignments/:assignmentId/close", asyncHandler(closeAssignmentController));
collaborationRoutes.get("/contacts", asyncHandler(listContactsController));
collaborationRoutes.get("/conversations", asyncHandler(listConversationsController));
collaborationRoutes.post("/conversations", asyncHandler(startConversationController));
collaborationRoutes.get("/conversations/:conversationId/messages", asyncHandler(listMessagesController));
collaborationRoutes.post("/conversations/:conversationId/messages", asyncHandler(createMessageController));
collaborationRoutes.get("/notifications", asyncHandler(listNotificationsController));
collaborationRoutes.post("/notifications/read", asyncHandler(markNotificationsReadController));
