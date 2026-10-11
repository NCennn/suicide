import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import {
  createAssignmentController,
  createMessageController,
  listAssignmentsController,
  listConversationsController,
  listMessagesController,
  listNotificationsController
} from "../controllers/collaborationController.js";

export const collaborationRoutes = Router();
collaborationRoutes.use(authenticate);
collaborationRoutes.get("/assignments", asyncHandler(listAssignmentsController));
collaborationRoutes.post("/assignments", asyncHandler(createAssignmentController));
collaborationRoutes.get("/conversations", asyncHandler(listConversationsController));
collaborationRoutes.get("/conversations/:conversationId/messages", asyncHandler(listMessagesController));
collaborationRoutes.post("/conversations/:conversationId/messages", asyncHandler(createMessageController));
collaborationRoutes.get("/notifications", asyncHandler(listNotificationsController));
