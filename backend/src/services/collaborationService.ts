import argon2 from "argon2";
import { randomBytes, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import type { Readable } from "node:stream";
import { Op, fn, col, type Transaction } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { Assignment, Conversation, ConversationMember, Message, Notification, PatientProfile, User, WhatsappOutbox, sequelize } from "../models/index.js";
import { writeAudit } from "./auditService.js";
import { privateMediaPath, writePrivateMedia } from "./mediaStorage.js";

const professionalRoles = ["psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"];

type CurrentUser = { id: string; role: string };

// shortcut: only direct patient-parent chats are verifiable; add relationship ownership before supporting parent groups.
async function parentCanAccess(user: User, conversationId: string) {
  if (user.status !== "active" || !user.whatsapp) return false;
  const members = await ConversationMember.findAll({
    where: { conversationId },
    include: [{ model: User, attributes: ["id", "role"] }]
  });
  const patient = members.find((member) => (member as ConversationMember & { User?: User }).User?.role === "patient");
  if (members.length !== 2 || !patient || !members.some((member) => String(member.userId) === String(user.id))) return false;
  const profile = await PatientProfile.findOne({ where: { userId: patient.userId }, attributes: ["parentWhatsapp"] });
  return profile?.parentWhatsapp === user.whatsapp;
}

async function requireMember(userId: string, conversationId: string) {
  const member = await ConversationMember.findOne({ where: { userId, conversationId } });
  if (!member) throw new HttpError(404, "CONVERSATION_NOT_FOUND", "Conversation not found");
  const user = await User.findByPk(userId);
  if (!user || (user.role === "parent" && !(await parentCanAccess(user, conversationId)))) {
    throw new HttpError(404, "CONVERSATION_NOT_FOUND", "Conversation not found");
  }
  return member;
}

// Percakapan langsung = percakapan yang anggotanya tepat dua orang ini.
async function findDirectConversationId(userA: string, userB: string, transaction?: Transaction): Promise<string | null> {
  const mine = await ConversationMember.findAll({ where: { userId: userA }, attributes: ["conversationId"], transaction });
  if (mine.length === 0) return null;
  const shared = await ConversationMember.findAll({
    where: { userId: userB, conversationId: { [Op.in]: mine.map((member) => member.conversationId) } },
    attributes: ["conversationId"],
    transaction
  });
  for (const member of shared) {
    const size = await ConversationMember.count({ where: { conversationId: member.conversationId }, transaction });
    if (size === 2) return String(member.conversationId);
  }
  return null;
}

async function findOrCreateDirectConversation(createdBy: string, userA: string, userB: string, transaction: Transaction) {
  const existingId = await findDirectConversationId(userA, userB, transaction);
  if (existingId) return { conversationId: existingId, created: false };
  const conversation = await Conversation.create({ createdBy, subject: null }, { transaction });
  await ConversationMember.bulkCreate(
    [{ conversationId: conversation.id, userId: userA }, { conversationId: conversation.id, userId: userB }],
    { transaction }
  );
  return { conversationId: String(conversation.id), created: true };
}

async function hasActiveAssignment(patientId: string, professionalId: string) {
  return (await Assignment.count({ where: { patientId, professionalId, status: "active" } })) > 0;
}

// Rekan pendamping: profesional lain dengan penugasan aktif ke pasien yang sama. Bukan grup: chat tetap dua orang.
async function careTeam(professional: CurrentUser) {
  const team = new Map<string, { colleague: User; patients: User[] }>();
  const mine = await Assignment.findAll({ where: { professionalId: professional.id, status: "active" }, attributes: ["patientId"] });
  const patientIds = [...new Set(mine.map((assignment) => assignment.patientId))];
  if (patientIds.length === 0) return team;

  const others = await Assignment.findAll({
    where: { patientId: { [Op.in]: patientIds }, status: "active", professionalId: { [Op.ne]: professional.id } },
    include: [
      { model: User, as: "professional", attributes: ["id", "fullName", "role"], where: { status: "active" } },
      { model: User, as: "patient", attributes: ["id", "fullName"] }
    ]
  });
  for (const assignment of others) {
    const { professional: colleague, patient } = assignment as Assignment & { professional?: User; patient?: User };
    if (!colleague || !patient) continue;
    const member = team.get(String(colleague.id)) ?? { colleague, patients: [] };
    member.patients.push(patient);
    team.set(String(colleague.id), member);
  }
  return team;
}

export async function createAssignment(assignedBy: string | null, patientId: string, professionalId: string, notes?: string) {
  if (patientId === professionalId) throw new HttpError(400, "INVALID_ASSIGNMENT", "Patient and professional must differ");
  const [patient, professional] = await Promise.all([User.findByPk(patientId), User.findByPk(professionalId)]);
  if (!patient || patient.role !== "patient") throw new HttpError(400, "INVALID_ASSIGNMENT", "Patient account is invalid");
  if (!professional || !professionalRoles.includes(professional.role) || professional.status !== "active") {
    throw new HttpError(400, "INVALID_ASSIGNMENT", "Professional account is invalid");
  }

  const duplicate = await Assignment.findOne({ where: { patientId, professionalId, status: "active" } });
  if (duplicate) throw new HttpError(409, "ASSIGNMENT_EXISTS", "This patient is already assigned to this professional");

  return sequelize.transaction(async (transaction) => {
    // Penugasan memakai ulang percakapan langsung yang sudah ada agar riwayat chat tidak terpecah.
    const { conversationId } = await findOrCreateDirectConversation(assignedBy ?? patientId, patientId, professionalId, transaction);
    const assignment = await Assignment.create(
      { patientId, professionalId, assignedBy, conversationId, notes: notes ?? null },
      { transaction }
    );
    await Notification.bulkCreate(
      [patientId, professionalId].map((userId) => ({
        userId,
        type: "assignment.created",
        payload: { assignmentId: assignment.id, conversationId }
      })),
      { transaction }
    );
    // Profesional yang mengisi nomor WhatsApp juga diberi tahu lewat WhatsApp; isi pesan tanpa nama pasien.
    if (professional.whatsapp) {
      await WhatsappOutbox.create(
        { toNumber: professional.whatsapp, recipient: "professional", kind: "new_patient", userId: Number(professionalId), conversationId: Number(conversationId) },
        { transaction }
      );
    }
    await writeAudit({ actorUserId: assignedBy, action: "assignment.created", targetType: "assignment", targetId: assignment.id });
    return { assignment, conversationId };
  });
}

export async function closeAssignment(closedBy: string, assignmentId: string) {
  const assignment = await Assignment.findByPk(assignmentId);
  if (!assignment) throw new HttpError(404, "ASSIGNMENT_NOT_FOUND", "Assignment not found");
  if (assignment.status === "closed") return assignment;
  await assignment.update({ status: "closed" });
  await writeAudit({ actorUserId: closedBy, action: "assignment.closed", targetType: "assignment", targetId: assignment.id });
  return assignment;
}

export async function listAssignments(user: CurrentUser) {
  const where = user.role === "patient" ? { patientId: user.id } : user.role === "admin" ? {} : { professionalId: user.id };
  const assignments = await Assignment.findAll({
    where,
    include: [
      { model: User, as: "patient", attributes: ["id", "fullName"] },
      { model: User, as: "professional", attributes: ["id", "fullName", "role"] }
    ],
    order: [["createdAt", "DESC"]]
  });
  return assignments.map((assignment) => {
    const related = assignment as Assignment & { patient?: User; professional?: User };
    return {
      id: assignment.id,
      status: assignment.status,
      notes: assignment.notes,
      conversationId: assignment.conversationId,
      createdAt: assignment.createdAt,
      patient: related.patient ? { id: related.patient.id, fullName: related.patient.fullName } : null,
      professional: related.professional
        ? { id: related.professional.id, fullName: related.professional.fullName, role: related.professional.role }
        : null
    };
  });
}

function nameMatches(fullName: string, search?: string) {
  return !search || fullName.toLocaleLowerCase("id-ID").includes(search.toLocaleLowerCase("id-ID"));
}

// Kontak yang boleh dihubungi: pasien -> semua profesional aktif; profesional -> pasien yang ditugaskan + rekan pendamping (careTeam).
export async function listContacts(user: CurrentUser, search?: string) {
  let contacts: User[] = [];
  let team: Awaited<ReturnType<typeof careTeam>> = new Map();
  if (user.role === "patient") {
    contacts = await User.findAll({
      where: { status: "active", role: { [Op.in]: professionalRoles } },
      attributes: ["id", "fullName", "role"],
      order: [["fullName", "ASC"]]
    });
  } else if (professionalRoles.includes(user.role)) {
    const assignments = await Assignment.findAll({ where: { professionalId: user.id, status: "active" }, attributes: ["patientId"] });
    const ids = [...new Set(assignments.map((assignment) => assignment.patientId))];
    contacts = ids.length
      ? await User.findAll({ where: { id: { [Op.in]: ids }, status: "active" }, attributes: ["id", "fullName", "role"], order: [["fullName", "ASC"]] })
      : [];
    team = await careTeam(user);
    contacts = [...contacts, ...[...team.values()].map((member) => member.colleague)].sort((a, b) => a.fullName.localeCompare(b.fullName, "id-ID"));
  }
  const filtered = contacts.filter((contact) => nameMatches(contact.fullName, search));
  return Promise.all(
    filtered.map(async (contact) => ({
      id: contact.id,
      fullName: contact.fullName,
      role: contact.role,
      conversationId: await findDirectConversationId(user.id, String(contact.id)),
      // Hanya rekan pendamping: pasien yang sama-sama didampingi.
      patients: team.get(String(contact.id))?.patients.map((patient) => ({ id: patient.id, fullName: patient.fullName }))
    }))
  );
}

export async function startConversation(user: CurrentUser, participantId: string) {
  if (String(participantId) === String(user.id)) throw new HttpError(400, "INVALID_PARTICIPANT", "Cannot start a conversation with yourself");
  const participant = await User.findByPk(participantId, { attributes: ["id", "role", "status", "whatsapp"] });
  if (!participant || participant.status !== "active") throw new HttpError(404, "CONTACT_NOT_FOUND", "Contact not found");

  if (user.role === "patient") {
    if (participant.role === "parent") {
      const profile = await PatientProfile.findOne({ where: { userId: user.id }, attributes: ["parentWhatsapp"] });
      if (!profile?.parentWhatsapp || participant.whatsapp !== profile.parentWhatsapp) {
        throw new HttpError(404, "CONTACT_NOT_FOUND", "Contact not found");
      }
    } else if (!professionalRoles.includes(participant.role)) {
      throw new HttpError(404, "CONTACT_NOT_FOUND", "Contact not found");
    }
  } else if (professionalRoles.includes(user.role)) {
    const existing = participant.role === "patient" ? await findDirectConversationId(user.id, participantId) : null;
    if (existing) return { conversationId: existing, created: false };
    const allowed = participant.role === "patient" ? await hasActiveAssignment(participantId, user.id) : (await careTeam(user)).has(String(participantId));
    if (!allowed) throw new HttpError(404, "CONTACT_NOT_FOUND", "Contact not found");
  } else {
    throw new HttpError(403, "FORBIDDEN", "Your role cannot start conversations");
  }

  const result = await sequelize.transaction((transaction) => findOrCreateDirectConversation(user.id, user.id, participantId, transaction));
  if (result.created) {
    await writeAudit({ actorUserId: user.id, action: "conversation.created", targetType: "conversation", targetId: result.conversationId });
  }
  return result;
}

export async function listMyConversations(userId: string, search?: string) {
  let memberships = await ConversationMember.findAll({ where: { userId }, attributes: ["conversationId", "joinedAt", "lastReadAt"] });
  const user = await User.findByPk(userId);
  if (!user) return [];
  if (user.role === "parent") {
    const allowed = await Promise.all(memberships.map((member) => parentCanAccess(user, String(member.conversationId))));
    memberships = memberships.filter((_, index) => allowed[index]);
  }
  const ids = memberships.map((member) => member.conversationId);
  if (ids.length === 0) return [];
  // Batas sudah dibaca: terakhir dibuka, atau sejak bergabung bila belum pernah (sama dengan pengingat WhatsApp).
  const readUntil = new Map(memberships.map((member) => [String(member.conversationId), member.lastReadAt ?? member.joinedAt]));

  const [conversations, members, latestIds] = await Promise.all([
    Conversation.findAll({ where: { id: { [Op.in]: ids } }, attributes: ["id", "subject", "createdAt"] }),
    ConversationMember.findAll({
      where: { conversationId: { [Op.in]: ids }, userId: { [Op.ne]: userId } },
      include: [{ model: User, attributes: ["id", "fullName", "role"] }]
    }),
    Message.findAll({
      where: { conversationId: { [Op.in]: ids } },
      attributes: [[fn("MAX", col("id")), "id"]],
      group: ["conversation_id"],
      raw: true
    }) as unknown as Promise<Array<{ id: number }>>
  ]);
  const latestMessages = latestIds.length
    ? await Message.findAll({
        where: { id: { [Op.in]: latestIds.map((row) => row.id) } },
        attributes: ["id", "conversationId", "senderId", "body", "mediaKind", "createdAt"]
      })
    : [];
  const lastByConversation = new Map(latestMessages.map((message) => [String(message.conversationId), message]));

  return conversations
    .map((conversation) => {
      const participants = members
        .filter((member) => String(member.conversationId) === String(conversation.id))
        .map((member) => (member as ConversationMember & { User?: User }).User)
        .filter((participant): participant is User => Boolean(participant))
        .map((participant) => ({ id: participant.id, fullName: participant.fullName, role: participant.role }));
      const last = lastByConversation.get(String(conversation.id));
      const readMark = readUntil.get(String(conversation.id));
      return {
        id: conversation.id,
        subject: conversation.subject,
        participants,
        lastMessage: last
          ? {
              body: last.body.length > 140 ? `${last.body.slice(0, 140)}…` : last.body,
              mediaKind: last.mediaKind ?? null,
              senderId: last.senderId,
              createdAt: last.createdAt
            }
          : null,
        lastActivityAt: last?.createdAt ?? conversation.createdAt,
        unread: Boolean(last && readMark && String(last.senderId) !== String(userId) && last.createdAt > readMark)
      };
    })
    .filter((conversation) => !search || conversation.participants.some((participant) => nameMatches(participant.fullName, search)))
    .sort((a, b) => new Date(b.lastActivityAt).valueOf() - new Date(a.lastActivityAt).valueOf());
}

export async function listMessages(userId: string, conversationId: string, before?: string) {
  const member = await requireMember(userId, conversationId);
  if (!before) await member.update({ lastReadAt: new Date() });
  const where: { conversationId: string; createdAt?: { [Op.lt]: Date } } = { conversationId };
  if (before) {
    const date = new Date(before);
    if (Number.isNaN(date.valueOf())) throw new HttpError(400, "INVALID_CURSOR", "before must be a valid date");
    where.createdAt = { [Op.lt]: date };
  }
  const messages = await Message.findAll({ where, limit: 50, order: [["createdAt", "DESC"]] });
  return messages.reverse().map(presentMessage);
}

// Daftar putih: mediaKey (path di server) tidak pernah dikirim ke klien.
function presentMessage({ id, conversationId, senderId, body, clientMessageId, mediaKind, mediaMime, createdAt }: Message) {
  return { id, conversationId, senderId, body, clientMessageId, mediaKind: mediaKind ?? null, mediaMime: mediaMime ?? null, createdAt };
}

type MessageMedia = { mediaKind: "voice" | "video"; mediaMime: string; mediaKey: string };

export async function sendMessage(userId: string, conversationId: string, body: string, clientMessageId?: string, media?: MessageMedia) {
  await requireMember(userId, conversationId);
  if (clientMessageId) {
    const existing = await Message.findOne({ where: { clientMessageId } });
    if (existing) {
      if (String(existing.conversationId) !== String(conversationId) || String(existing.senderId) !== String(userId)) {
        throw new HttpError(409, "MESSAGE_ID_REUSED", "clientMessageId was already used");
      }
      return presentMessage(existing);
    }
  }
  const message = await Message.create({ conversationId, senderId: userId, body, clientMessageId: clientMessageId ?? null, ...media });
  const members = await ConversationMember.findAll({ where: { conversationId } });
  await Notification.bulkCreate(
    members
      .filter((member) => String(member.userId) !== String(userId))
      .map((member) => ({ userId: member.userId, type: "message.created", payload: { conversationId, messageId: message.id } }))
  );
  await writeAudit({ actorUserId: userId, action: "message.created", targetType: "message", targetId: message.id });
  return presentMessage(message);
}

// Voice note (audio/*) atau video note (video/*) dari perekam di chat; berkas disimpan di storage privat.
export async function sendMediaMessage(userId: string, conversationId: string, mimeType: string, request: Readable) {
  await requireMember(userId, conversationId);
  const mediaKind = mimeType.startsWith("audio/") ? "voice" : mimeType.startsWith("video/") ? "video" : null;
  if (!mediaKind || mimeType.length > 80) throw new HttpError(400, "INVALID_MEDIA", "A voice or video note is required");
  const mediaKey = `chat/${conversationId}/${randomUUID()}.media`;
  await writePrivateMedia(request, mediaKey);
  try {
    return await sendMessage(userId, conversationId, "", undefined, { mediaKind, mediaMime: mimeType, mediaKey });
  } catch (error) {
    await rm(privateMediaPath(mediaKey), { force: true });
    throw error;
  }
}

// Hanya anggota percakapan; pesan dari percakapan lain disamarkan sebagai 404.
export async function getMessageMedia(userId: string, conversationId: string, messageId: string) {
  await requireMember(userId, conversationId);
  const message = await Message.findOne({ where: { id: messageId, conversationId }, attributes: ["mediaKey", "mediaMime"] });
  if (!message?.mediaKey) throw new HttpError(404, "MESSAGE_MEDIA_NOT_FOUND", "Message media not found");
  return { file: privateMediaPath(message.mediaKey), mimeType: message.mediaMime ?? "application/octet-stream" };
}

export async function markNotificationsRead(userId: string) {
  await Notification.update({ readAt: new Date() }, { where: { userId, readAt: null } });
}

export function listNotifications(userId: string) {
  return Notification.findAll({ where: { userId }, attributes: ["id", "type", "payload", "readAt", "createdAt"], order: [["createdAt", "DESC"]], limit: 50 });
}

export async function listCompanions(patientId: string) {
  const [profile, professionals] = await Promise.all([
    PatientProfile.findOne({ where: { userId: patientId }, attributes: ["parentWhatsapp"] }),
    User.findAll({
      where: {
        role: { [Op.in]: professionalRoles },
        status: "active"
      },
      attributes: ["id", "fullName", "role"],
      order: [["role", "ASC"], ["fullName", "ASC"]]
    })
  ]);
  const parents = profile?.parentWhatsapp
    ? await User.findAll({
        where: { role: "parent", status: "active", whatsapp: profile.parentWhatsapp },
        attributes: ["id", "fullName", "role"],
        order: [["fullName", "ASC"]]
      })
    : [];
  return {
    parentWhatsapp: profile?.parentWhatsapp ?? null,
    parents: parents.map((u) => ({
      id: String(u.id),
      fullName: u.fullName,
      role: u.role
    })),
    professionals: professionals.map((u) => ({
      id: String(u.id),
      fullName: u.fullName,
      role: u.role
    }))
  };
}

export async function startParentProfileConversation(patientId: string) {
  const profile = await PatientProfile.findOne({ where: { userId: patientId }, attributes: ["parentWhatsapp"] });
  if (!profile?.parentWhatsapp) {
    throw new HttpError(409, "PARENT_WHATSAPP_REQUIRED", "Parent WhatsApp number is required");
  }
  const whatsapp = profile.parentWhatsapp;
  const parents = await User.findAll({ where: { role: "parent", whatsapp }, limit: 2 });
  if (parents.length > 1) throw new HttpError(409, "PARENT_PHONE_AMBIGUOUS", "More than one parent uses this phone number");
  let parentUser = parents[0];
  if (!parentUser) {
    const digits = whatsapp.replace(/\D/g, "");
    const fallbackEmail = `parent.${digits}@lenntera.local`;
    const [foundOrCreated] = await User.findOrCreate({
      where: { email: fallbackEmail },
      defaults: {
        email: fallbackEmail,
        passwordHash: await argon2.hash(randomBytes(32).toString("base64url"), { type: argon2.argon2id }),
        fullName: "Orang Tua / Wali",
        role: "parent",
        whatsapp,
        status: "active",
        mustChangePassword: false
      }
    });
    parentUser = foundOrCreated;
  }
  if (parentUser.role !== "parent" || parentUser.status !== "active" || parentUser.whatsapp !== whatsapp) {
    throw new HttpError(409, "PARENT_ACCOUNT_INVALID", "Parent account does not match the current contact");
  }

  const result = await sequelize.transaction((transaction) =>
    findOrCreateDirectConversation(patientId, patientId, String(parentUser!.id), transaction)
  );
  if (result.created) {
    await writeAudit({ actorUserId: patientId, action: "conversation.created", targetType: "conversation", targetId: result.conversationId });
  }
  return result;
}
