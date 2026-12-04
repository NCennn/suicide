import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";
import { optionalSearch, requireId, validateAssignmentInput, validateLecturerPhone, validateMessageInput, validateStartConversation } from "../validators/collaborationValidators.js";
import {
  assignLecturerByPhone,
  closeAssignment,
  createAssignment,
  getMessageMedia,
  listAssignments,
  listCompanions,
  listContacts,
  listMessages,
  listMyConversations,
  listNotifications,
  markNotificationsRead,
  sendMediaMessage,
  sendMessage,
  startConversation,
  startParentProfileConversation
} from "../services/collaborationService.js";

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

// Hanya pasien: terhubung ke dosen pendamping lewat nomor HP dosen; hasilnya percakapan yang langsung dibuka.
export async function assignLecturerController(req: Request, res: Response) {
  const current = user(req);
  if (current.role !== "patient") throw new HttpError(403, "FORBIDDEN", "Only patients choose their lecturer");
  res.json(ok(await assignLecturerByPhone(current.id, validateLecturerPhone(req.body).phone)));
}

export async function listCompanionsController(req: Request, res: Response) {
  const current = user(req);
  if (current.role !== "patient") throw new HttpError(403, "FORBIDDEN", "Only patients can view companions");
  res.json(ok(await listCompanions(current.id)));
}

export async function startParentChatController(req: Request, res: Response) {
  const current = user(req);
  if (current.role !== "patient") throw new HttpError(403, "FORBIDDEN", "Only patients can start parent chat");
  const result = await startParentProfileConversation(current.id);
  res.status(result.created ? 201 : 200).json(ok(result));
}

export async function listAssignmentsController(req: Request, res: Response) {
  res.json(ok({ assignments: await listAssignments(user(req)) }));
}

export async function closeAssignmentController(req: Request, res: Response) {
  const current = user(req);
  if (current.role !== "admin") throw new HttpError(403, "FORBIDDEN", "Only admins can close assignments");
  res.json(ok({ assignment: await closeAssignment(current.id, requireId(req.params.assignmentId, "assignmentId")) }));
}

export async function listContactsController(req: Request, res: Response) {
  res.json(ok({ contacts: await listContacts(user(req), optionalSearch(req.query.search)) }));
}

export async function startConversationController(req: Request, res: Response) {
  const result = await startConversation(user(req), validateStartConversation(req.body).participantId);
  res.status(result.created ? 201 : 200).json(ok(result));
}

export async function listConversationsController(req: Request, res: Response) {
  res.json(ok({ conversations: await listMyConversations(user(req).id, optionalSearch(req.query.search)) }));
}

export async function listMessagesController(req: Request, res: Response) {
  res.json(ok({ messages: await listMessages(user(req).id, requireId(req.params.conversationId, "conversationId"), typeof req.query.before === "string" ? req.query.before : undefined) }));
}

export async function createMessageController(req: Request, res: Response) {
  const input = validateMessageInput(req.body);
  res.status(201).json(ok({ message: await sendMessage(user(req).id, requireId(req.params.conversationId, "conversationId"), input.body, input.clientMessageId) }));
}

// Body mentah (audio/* atau video/*) di-stream ke storage privat, sama dengan unggahan video.
export async function createMediaMessageController(req: Request, res: Response) {
  const conversationId = requireId(req.params.conversationId, "conversationId");
  res.status(201).json(ok({ message: await sendMediaMessage(user(req).id, conversationId, req.header("content-type") ?? "", req) }));
}

export async function messageMediaController(req: Request, res: Response) {
  const { file, mimeType } = await getMessageMedia(user(req).id, requireId(req.params.conversationId, "conversationId"), requireId(req.params.messageId, "messageId"));
  res.type(mimeType).sendFile(file);
}

export async function listNotificationsController(req: Request, res: Response) {
  res.json(ok({ notifications: await listNotifications(user(req).id) }));
}

export async function markNotificationsReadController(req: Request, res: Response) {
  await markNotificationsRead(user(req).id);
  res.json(ok({ success: true }));
}
