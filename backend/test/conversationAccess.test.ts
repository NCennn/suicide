import { PassThrough } from "node:stream";
import { Op } from "sequelize";
import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindByPk = vi.fn();
const userFindAll = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindAll = vi.fn();
const flowFindOne = vi.fn();
const flowFindAll = vi.fn();
const memberFindAll = vi.fn();
const memberFindOne = vi.fn();
const conversationFindAll = vi.fn();
const messageFindOne = vi.fn();
const messageFindAll = vi.fn();
const transaction = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { count: assignmentCount, findAll: assignmentFindAll },
  ConsultationFlow: { findOne: flowFindOne, findAll: flowFindAll },
  Conversation: { findAll: conversationFindAll },
  ConversationMember: { findAll: memberFindAll, findOne: memberFindOne, count: vi.fn() },
  Message: { findOne: messageFindOne, findAll: messageFindAll },
  Notification: {},
  User: { findByPk: userFindByPk, findAll: userFindAll },
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { getMessageMedia, listContacts, listMessages, listMyConversations, sendMediaMessage, startConversation } = await import(
  "../src/services/collaborationService.js"
);

beforeEach(() => {
  vi.clearAllMocks();
  memberFindAll.mockResolvedValue([]);
  transaction.mockResolvedValue({ conversationId: "50", created: true });
});

describe("starting conversations", () => {
  // Dosen lewat nomor HP dosen setelah tes, psikolog setelah rujukan dosen; tanpa penugasan aktif kontak disamarkan sebagai 404.
  it("lets a patient contact a lecturer only while assigned", async () => {
    userFindByPk.mockResolvedValue({ id: 10, role: "lecturer", status: "active" });
    assignmentCount.mockResolvedValue(0);
    await expect(startConversation({ id: "1", role: "patient" }, "10")).rejects.toMatchObject({ status: 404 });
    expect(transaction).not.toHaveBeenCalled();
    assignmentCount.mockResolvedValue(1);
    await expect(startConversation({ id: "1", role: "patient" }, "10")).resolves.toEqual({ conversationId: "50", created: true });
  });

  it("lets a patient contact a psychologist without an assignment", async () => {
    userFindByPk.mockResolvedValue({ id: 10, role: "psychologist", status: "active" });
    assignmentCount.mockResolvedValue(0);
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
  it("lists only a patient's assigned professionals, marked while the latest consultation is ongoing", async () => {
    assignmentFindAll.mockResolvedValue([{ professionalId: 10 }]);
    userFindAll.mockResolvedValue([{ id: 10, fullName: "Dosen Pendamping", role: "lecturer" }]);
    flowFindOne.mockResolvedValue({ status: "with_lecturer" });
    expect((await listContacts({ id: "1", role: "patient" })).map((contact) => contact.inConsultation)).toEqual([true]);
    // Bukan lagi semua dosen aktif: hanya profesional dengan penugasan aktif ke pasien ini.
    expect(userFindAll).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: "active" }) }));
    flowFindOne.mockResolvedValue({ status: "completed" });
    expect((await listContacts({ id: "1", role: "patient" })).map((contact) => contact.inConsultation)).toEqual([false]);
  });
});

describe("care team contacts", () => {
  const psychologist = { id: "10", role: "psychologist" };
  const openCase = [{ patientId: 1, status: "with_psychologist", recommendedAt: new Date() }];
  const closedCase = [{ patientId: 1, status: "completed", completedBy: 10, recommendedAt: new Date() }];
  // Penugasan aktif psikolog internal ini ke pasien 1, lalu penugasan aktif profesional lain ke pasien yang sama.
  function assigned(colleagues: Array<{ id: number; fullName: string; role: string }>) {
    assignmentFindAll.mockImplementation(async ({ where }) =>
      where.professionalId === psychologist.id ? [{ patientId: 1 }] : colleagues.map((professional) => ({ patientId: 1, professional, patient: { id: 1, fullName: "Budi" } }))
    );
  }

  beforeEach(() => {
    userFindAll.mockResolvedValue([{ id: 1, fullName: "Budi", role: "patient" }]);
  });

  it("lists colleagues on the same open case with the shared patient, but not ones not yet referred", async () => {
    assigned([
      { id: 20, fullName: "Dosen Pendamping", role: "lecturer" },
      { id: 40, fullName: "Psikiater Belum Dirujuk", role: "psychiatrist" }
    ]);
    flowFindAll.mockResolvedValue(openCase);
    const contacts = await listContacts(psychologist);
    expect(contacts.map((contact) => [contact.fullName, contact.patients?.map((patient) => patient.fullName)])).toEqual([
      ["Budi", undefined],
      ["Dosen Pendamping", ["Budi"]]
    ]);
  });

  it("drops colleagues once the case is closed", async () => {
    assigned([{ id: 20, fullName: "Dosen Pendamping", role: "lecturer" }]);
    flowFindAll.mockResolvedValue(closedCase);
    expect((await listContacts(psychologist)).map((contact) => contact.fullName)).toEqual(["Budi"]);
  });

  it("lets a professional start a chat only with a colleague on the same open case", async () => {
    assigned([{ id: 20, fullName: "Dosen Pendamping", role: "lecturer" }]);
    userFindByPk.mockResolvedValue({ id: 20, role: "lecturer", status: "active" });
    flowFindAll.mockResolvedValue(openCase);
    await expect(startConversation(psychologist, "20")).resolves.toEqual({ conversationId: "50", created: true });

    transaction.mockClear();
    flowFindAll.mockResolvedValue(closedCase);
    await expect(startConversation(psychologist, "20")).rejects.toMatchObject({ status: 404 });
    userFindByPk.mockResolvedValue({ id: 21, role: "lecturer", status: "active" });
    flowFindAll.mockResolvedValue(openCase);
    await expect(startConversation(psychologist, "21")).rejects.toMatchObject({ status: 404 });
    expect(transaction).not.toHaveBeenCalled();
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
    const update = vi.fn();
    memberFindOne.mockResolvedValue({ id: 1, update });
    const [message] = await listMessages("1", "50");
    // Membuka pesan terbaru menandai percakapan sudah dibaca; memuat riwayat lama tidak.
    expect(update).toHaveBeenCalledWith({ lastReadAt: expect.any(Date) });
    await listMessages("1", "50", "2026-10-24T00:00:00.000Z");
    expect(update).toHaveBeenCalledTimes(1);
    expect(message).toMatchObject({ id: 9, mediaKind: "voice", mediaMime: "audio/webm" });
    expect(message).not.toHaveProperty("mediaKey");
  });
});

describe("new messages", () => {
  it("marks a conversation unread only when the other person wrote last, after it was last opened (or joined)", async () => {
    const at = (time: string) => new Date(`2026-10-25T${time}:00Z`);
    memberFindAll
      .mockResolvedValueOnce([
        { conversationId: 50, joinedAt: at("08:00"), lastReadAt: null },
        { conversationId: 51, joinedAt: at("08:00"), lastReadAt: at("10:00") },
        { conversationId: 52, joinedAt: at("08:00"), lastReadAt: at("09:00") }
      ])
      .mockResolvedValueOnce([50, 51, 52].map((conversationId) => ({ conversationId, User: { id: 10, fullName: "Bu Dosen", role: "lecturer" } })));
    conversationFindAll.mockResolvedValue([50, 51, 52].map((id) => ({ id, subject: null, createdAt: at("08:00") })));
    messageFindAll.mockResolvedValueOnce([{ id: 1 }, { id: 2 }, { id: 3 }]).mockResolvedValueOnce([
      { id: 1, conversationId: 50, senderId: 10, body: "Halo", mediaKind: null, createdAt: at("09:30") },
      { id: 2, conversationId: 51, senderId: 10, body: "Halo", mediaKind: null, createdAt: at("09:30") },
      { id: 3, conversationId: 52, senderId: 1, body: "Terima kasih", mediaKind: null, createdAt: at("09:30") }
    ]);
    const unread = Object.fromEntries((await listMyConversations("1")).map((conversation) => [conversation.id, conversation.unread]));
    // 50: belum pernah dibuka; 51: dibuka setelah pesan terakhir; 52: pesan terakhir milik sendiri.
    expect(unread).toEqual({ 50: true, 51: false, 52: false });
  });
});
