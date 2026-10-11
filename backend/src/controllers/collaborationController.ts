import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";
import { validateAssignmentInput, validateMessageInput, requireId } from "../validators/collaborationValidators.js";
import { createAssignment, listAssignments, listMessages, listMyConversations, listNotifications, sendMessage } from "../services/collaborationService.js";

function user(req: Request) {
  if (!req.user) throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  return req.user;
}

export async function createAssignmentController(req: Request, res: Response) {
  const current = user(req);
  if (current.role !== "admin") throw new HttpError(403, "FORBIDDEN", "Only admins can create assignments");
  const input = validateAssignmentInput(req.body);
  res.status(201).json(ok(await createAssignment(current.id, input.patientId, input.professionalId, input.notes)));
}

export async function listAssignmentsController(req: Request, res: Response) {
  res.json(ok({ assignments: await listAssignments(user(req)) }));
}

export async function listConversationsController(req: Request, res: Response) {
  res.json(ok({ conversations: await listMyConversations(user(req).id) }));
}

export async function listMessagesController(req: Request, res: Response) {
  res.json(ok({ messages: await listMessages(user(req).id, requireId(req.params.conversationId, "conversationId"), typeof req.query.before === "string" ? req.query.before : undefined) }));
}

export async function createMessageController(req: Request, res: Response) {
  const input = validateMessageInput(req.body);
  res.status(201).json(ok({ message: await sendMessage(user(req).id, requireId(req.params.conversationId, "conversationId"), input.body, input.clientMessageId) }));
}

export async function listNotificationsController(req: Request, res: Response) {
  res.json(ok({ notifications: await listNotifications(user(req).id) }));
}
