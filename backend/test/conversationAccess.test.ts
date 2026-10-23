import { PassThrough } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindByPk = vi.fn();
const userFindAll = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindAll = vi.fn();
const flowFindOne = vi.fn();
const memberFindAll = vi.fn();
const memberFindOne = vi.fn();
const messageFindOne = vi.fn();
const messageFindAll = vi.fn();
const transaction = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { count: assignmentCount, findAll: assignmentFindAll },
  ConsultationFlow: { findOne: flowFindOne },
  Conversation: {},
  ConversationMember: { findAll: memberFindAll, findOne: memberFindOne, count: vi.fn() },
  Message: { findOne: messageFindOne, findAll: messageFindAll },
  Notification: {},
  User: { findByPk: userFindByPk, findAll: userFindAll },
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { getMessageMedia, listContacts, listMessages, sendMediaMessage, startConversation } = await import("../src/services/collaborationService.js");

beforeEach(() => {
  vi.clearAllMocks();
  memberFindAll.mockResolvedValue([]);
  transaction.mockResolvedValue({ conversationId: "50", created: true });
});

describe("starting conversations", () => {
  it("lets a patient contact any active lecturer", async () => {
    userFindByPk.mockResolvedValue({ id: 10, role: "lecturer", status: "active" });
    await expect(startConversation({ id: "1", role: "patient" }, "10")).resolves.toEqual({ conversationId: "50", created: true });
  });

  it("lets a patient contact a psychologist only after being assigned (lecturer recommendation)", async () => {
    userFindByPk.mockResolvedValue({ id: 10, role: "psychologist", status: "active" });
    assignmentCount.mockResolvedValue(0);
    await expect(startConversation({ id: "1", role: "patient" }, "10")).rejects.toMatchObject({ status: 404 });
    expect(transaction).not.toHaveBeenCalled();
    assignmentCount.mockResolvedValue(1);
    await expect(startConversation({ id: "1", role: "patient" }, "10")).resolves.toEqual({ conversationId: "50", created: true });
  });

  it("does not let a patient start a chat with another patient", async () => {
    userFindByPk.mockResolvedValue({ id: 2, role: "patient", status: "active" });
    await expect(startConversation({ id: "1", role: "patient" }, "2")).rejects.toMatchObject({ status: 404 });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("does not let a professional contact an unassigned patient", async () => {
    userFindByPk.mockResolvedValue({ id: 2, role: "patient", status: "active" });
    assignmentCount.mockResolvedValue(0);
    await expect(startConversation({ id: "10", role: "psychologist" }, "2")).rejects.toMatchObject({ status: 404 });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("blocks admins and inactive contacts", async () => {
    userFindByPk.mockResolvedValue({ id: 10, role: "psychologist", status: "active" });
    await expect(startConversation({ id: "99", role: "admin" }, "10")).rejects.toMatchObject({ status: 403 });
    userFindByPk.mockResolvedValue({ id: 10, role: "psychologist", status: "inactive" });
    await expect(startConversation({ id: "1", role: "patient" }, "10")).rejects.toMatchObject({ status: 404 });
  });
});

describe("contacts in consultation", () => {
  it("marks a patient's assigned professionals only while the latest consultation is ongoing", async () => {
    assignmentFindAll.mockResolvedValue([{ professionalId: 10 }]);
    userFindAll.mockResolvedValue([
      { id: 10, fullName: "Dosen Pendamping", role: "lecturer" },
      { id: 11, fullName: "Dosen Lain", role: "lecturer" }
    ]);
    flowFindOne.mockResolvedValue({ status: "with_lecturer" });
    expect((await listContacts({ id: "1", role: "patient" })).map((contact) => contact.inConsultation)).toEqual([true, false]);
    flowFindOne.mockResolvedValue({ status: "completed" });
    expect((await listContacts({ id: "1", role: "patient" })).map((contact) => contact.inConsultation)).toEqual([false, false]);
  });
});

describe("voice and video notes", () => {
  it("only lets conversation members send or play notes", async () => {
    memberFindOne.mockResolvedValue(null);
    await expect(sendMediaMessage("1", "50", "audio/webm", new PassThrough())).rejects.toMatchObject({ status: 404 });
    await expect(getMessageMedia("1", "50", "9")).rejects.toMatchObject({ status: 404 });
    expect(messageFindOne).not.toHaveBeenCalled();
  });

  it("accepts only audio or video recordings", async () => {
    memberFindOne.mockResolvedValue({ id: 1 });
    await expect(sendMediaMessage("1", "50", "text/html", new PassThrough())).rejects.toMatchObject({ status: 400, code: "INVALID_MEDIA" });
  });

  it("reads media only inside the same conversation and never sends the storage key", async () => {
    memberFindOne.mockResolvedValue({ id: 1 });
    messageFindOne.mockResolvedValue(null);
    await expect(getMessageMedia("1", "50", "9")).rejects.toMatchObject({ status: 404 });
    expect(messageFindOne).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "9", conversationId: "50" } }));

    messageFindAll.mockResolvedValue([
      { id: 9, conversationId: 50, senderId: 1, body: "", clientMessageId: null, mediaKind: "voice", mediaMime: "audio/webm", mediaKey: "chat/50/x.media", createdAt: new Date() }
    ]);
    const [message] = await listMessages("1", "50");
    expect(message).toMatchObject({ id: 9, mediaKind: "voice", mediaMime: "audio/webm" });
    expect(message).not.toHaveProperty("mediaKey");
  });
});
