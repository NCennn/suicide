import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { Assignment, Conversation, ConversationMember, Message, Notification, User, sequelize } from "../models/index.js";
import { writeAudit } from "./auditService.js";

async function requireMember(userId: string, conversationId: string) {
  const member = await ConversationMember.findOne({ where: { userId, conversationId } });
  if (!member) throw new HttpError(404, "CONVERSATION_NOT_FOUND", "Conversation not found");
}

export async function createAssignment(assignedBy: string, patientId: string, professionalId: string, notes?: string) {
  if (patientId === professionalId) throw new HttpError(400, "INVALID_ASSIGNMENT", "Patient and professional must differ");
  const [patient, professional] = await Promise.all([User.findByPk(patientId), User.findByPk(professionalId)]);
  if (!patient || patient.role !== "patient") throw new HttpError(400, "INVALID_ASSIGNMENT", "Patient account is invalid");
  if (!professional || !["lecturer", "psychologist"].includes(professional.role)) {
    throw new HttpError(400, "INVALID_ASSIGNMENT", "Professional account is invalid");
  }

  return sequelize.transaction(async (transaction) => {
    const conversation = await Conversation.create({ createdBy: assignedBy, subject: "Kalbu follow-up" }, { transaction });
    await ConversationMember.bulkCreate(
      [{ conversationId: conversation.id, userId: patientId }, { conversationId: conversation.id, userId: professionalId }],
      { transaction }
    );
    const assignment = await Assignment.create(
      { patientId, professionalId, assignedBy, conversationId: conversation.id, notes: notes ?? null },
      { transaction }
    );
    await Notification.bulkCreate(
      [patientId, professionalId].map((userId) => ({
        userId,
        type: "assignment.created",
        payload: { assignmentId: assignment.id, conversationId: conversation.id }
      })),
      { transaction }
    );
    await writeAudit({ actorUserId: assignedBy, action: "assignment.created", targetType: "assignment", targetId: assignment.id });
    return { assignment, conversation };
  });
}

export function listAssignments(user: { id: string; role: string }) {
  const where = user.role === "patient" ? { patientId: user.id } : user.role === "admin" ? {} : { professionalId: user.id };
  return Assignment.findAll({ where, order: [["createdAt", "DESC"]] });
}

export function listMyConversations(userId: string) {
  return Conversation.findAll({
    include: [{ model: ConversationMember, where: { userId }, attributes: [] }],
    order: [["createdAt", "DESC"]]
  });
}

export async function listMessages(userId: string, conversationId: string, before?: string) {
  await requireMember(userId, conversationId);
  const where: { conversationId: string; createdAt?: { [Op.lt]: Date } } = { conversationId };
  if (before) {
    const date = new Date(before);
    if (Number.isNaN(date.valueOf())) throw new HttpError(400, "INVALID_CURSOR", "before must be a valid date");
    where.createdAt = { [Op.lt]: date };
  }
  const messages = await Message.findAll({ where, limit: 50, order: [["createdAt", "DESC"]] });
  return messages.reverse();
}

export async function sendMessage(userId: string, conversationId: string, body: string, clientMessageId?: string) {
  await requireMember(userId, conversationId);
  if (clientMessageId) {
    const existing = await Message.findOne({ where: { clientMessageId } });
    if (existing) {
      if (existing.conversationId !== conversationId || existing.senderId !== userId) {
        throw new HttpError(409, "MESSAGE_ID_REUSED", "clientMessageId was already used");
      }
      return existing;
    }
  }
  const message = await Message.create({ conversationId, senderId: userId, body, clientMessageId: clientMessageId ?? null });
  const members = await ConversationMember.findAll({ where: { conversationId } });
  await Notification.bulkCreate(
    members
      .filter((member) => member.userId !== userId)
      .map((member) => ({ userId: member.userId, type: "message.created", payload: { conversationId, messageId: message.id } }))
  );
  await writeAudit({ actorUserId: userId, action: "message.created", targetType: "message", targetId: message.id });
  return message;
}

export function listNotifications(userId: string) {
  return Notification.findAll({ where: { userId }, attributes: ["id", "type", "payload", "readAt", "createdAt"], order: [["createdAt", "DESC"]], limit: 50 });
}
