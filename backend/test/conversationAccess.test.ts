import argon2 from "argon2";
import { PassThrough } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";

const profileFindOne = vi.fn();
const userFindOrCreate = vi.fn();
const userFindByPk = vi.fn();
const userFindAll = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindAll = vi.fn();
const memberFindAll = vi.fn();
const memberFindOne = vi.fn();
const conversationFindAll = vi.fn();
const messageFindOne = vi.fn();
const messageFindAll = vi.fn();
const transaction = vi.fn();

vi.mock("../src/models/index.js", () => ({
  PatientProfile: { findOne: profileFindOne },
  Assignment: { count: assignmentCount, findAll: assignmentFindAll },
  Conversation: { findAll: conversationFindAll },
  ConversationMember: { findAll: memberFindAll, findOne: memberFindOne, count: vi.fn() },
  Message: { findOne: messageFindOne, findAll: messageFindAll },
  Notification: {},
  User: { findByPk: userFindByPk, findAll: userFindAll, findOrCreate: userFindOrCreate },
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { getMessageMedia, listContacts, listMessages, listMyConversations, sendMediaMessage, sendMessage, startConversation, listCompanions, startParentProfileConversation } = await import(
  "../src/services/collaborationService.js"
);

beforeEach(() => {
  vi.resetAllMocks();
  userFindByPk.mockResolvedValue({ id: 1, role: "adolescent", status: "active" });
  memberFindAll.mockResolvedValue([]);
  transaction.mockResolvedValue({ conversationId: "50", created: true });
});

describe("starting conversations", () => {
  it("lets both adolescent and adolescent_cancer contact any active professional role without an assignment", async () => {
    for (const patientRole of ["adolescent", "adolescent_cancer"] as const) {
      for (const role of ["psychologist", "psychiatrist", "psychiatric_nurse"]) {
        userFindByPk.mockResolvedValue({ id: 10, role, status: "active" });
        assignmentCount.mockResolvedValue(0);
        await expect(startConversation({ id: "1", role: patientRole }, "10")).resolves.toEqual({ conversationId: "50", created: true });
      }
    }
  });

  it("does not let a patient start a chat with another patient", async () => {
    userFindByPk.mockResolvedValue({ id: 2, role: "adolescent", status: "active" });
    await expect(startConversation({ id: "1", role: "adolescent" }, "2")).rejects.toMatchObject({ status: 404 });
    userFindByPk.mockResolvedValue({ id: 2, role: "adolescent_cancer", status: "active" });
    await expect(startConversation({ id: "1", role: "adolescent_cancer" }, "2")).rejects.toMatchObject({ status: 404 });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("does not let a professional contact an unassigned patient", async () => {
    userFindByPk.mockResolvedValue({ id: 2, role: "adolescent", status: "active" });
    assignmentCount.mockResolvedValue(0);
    await expect(startConversation({ id: "10", role: "psychologist" }, "2")).rejects.toMatchObject({ status: 404 });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("blocks admins and inactive contacts", async () => {
    userFindByPk.mockResolvedValue({ id: 10, role: "psychologist", status: "active" });
    await expect(startConversation({ id: "99", role: "admin" }, "10")).rejects.toMatchObject({ status: 403 });
    userFindByPk.mockResolvedValue({ id: 10, role: "psychologist", status: "inactive" });
    await expect(startConversation({ id: "1", role: "adolescent" }, "10")).rejects.toMatchObject({ status: 404 });
  });
});

describe("patient contacts", () => {
  it("lists all active clinical professionals for a patient", async () => {
    userFindAll.mockResolvedValue([
      { id: 10, fullName: "Ns. Ani", role: "psychiatric_nurse" },
      { id: 11, fullName: "Dr. Budi", role: "psychiatrist" }
    ]);
    const contacts = await listContacts({ id: "1", role: "adolescent_cancer" });
    expect(contacts.map((contact) => contact.fullName)).toEqual(["Ns. Ani", "Dr. Budi"]);
    expect(userFindAll).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: "active" }) }));
  });
});

describe("care team contacts", () => {
  const psychologist = { id: "10", role: "psychologist" };
  function assigned(colleagues: Array<{ id: number; fullName: string; role: string }>) {
    assignmentFindAll.mockImplementation(async ({ where }) =>
      where.professionalId === psychologist.id ? [{ patientId: 1 }] : colleagues.map((professional) => ({ patientId: 1, professional, patient: { id: 1, fullName: "Budi" } }))
    );
  }

  beforeEach(() => {
    userFindAll.mockResolvedValue([{ id: 1, fullName: "Budi", role: "adolescent" }]);
  });

  it("lists colleagues actively assigned to the same patient", async () => {
    assigned([
      { id: 20, fullName: "Ns. Sari", role: "psychiatric_nurse" },
      { id: 40, fullName: "Dr. Eko", role: "psychiatrist" }
    ]);
    const contacts = await listContacts(psychologist);
    expect(contacts.map((contact) => [contact.fullName, contact.patients?.map((patient) => patient.fullName)])).toEqual([
      ["Budi", undefined],
      ["Dr. Eko", ["Budi"]],
      ["Ns. Sari", ["Budi"]]
    ]);
  });

  it("lets a professional start a chat only with a colleague assigned to the same patient", async () => {
    assigned([{ id: 20, fullName: "Ns. Sari", role: "psychiatric_nurse" }]);
    userFindByPk.mockResolvedValue({ id: 20, role: "psychiatric_nurse", status: "active" });
    await expect(startConversation(psychologist, "20")).resolves.toEqual({ conversationId: "50", created: true });

    transaction.mockClear();
    userFindByPk.mockResolvedValue({ id: 21, role: "psychiatric_nurse", status: "active" });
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
      .mockResolvedValueOnce([50, 51, 52].map((conversationId) => ({ conversationId, User: { id: 10, fullName: "Ns. Sari", role: "psychiatric_nurse" } })));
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


describe("parent relationship safeguards", () => {
  const phone = "6281234567890";
  const parent = { id: 20, role: "parent", status: "active", whatsapp: phone };

  it("limits parent contacts to the authenticated patient's current parent phone", async () => {
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    userFindAll.mockResolvedValueOnce([]).mockResolvedValueOnce([{ ...parent, fullName: "Parent" }]);
    expect((await listCompanions("1")).parents).toHaveLength(1);
    expect(profileFindOne).toHaveBeenCalledWith({ where: { userId: "1" }, attributes: ["parentWhatsapp"] });
    expect(userFindAll).toHaveBeenLastCalledWith(expect.objectContaining({ where: { role: "parent", status: "active", whatsapp: phone } }));
    userFindAll.mockClear().mockResolvedValue([]);
    profileFindOne.mockResolvedValue(null);
    expect((await listCompanions("1")).parents).toEqual([]);
    expect(userFindAll).toHaveBeenCalledTimes(1);
  });

  it("rejects arbitrary parents, even with an old conversation, and accepts the current contact", async () => {
    userFindByPk.mockResolvedValue(parent);
    memberFindAll.mockResolvedValue([{ conversationId: 50 }]);
    for (const profile of [null, { parentWhatsapp: null }, { parentWhatsapp: "6289999999999" }]) {
      profileFindOne.mockResolvedValue(profile);
      await expect(startConversation({ id: "1", role: "adolescent" }, "20")).rejects.toMatchObject({ status: 404 });
    }
    expect(transaction).not.toHaveBeenCalled();
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    await expect(startConversation({ id: "1", role: "adolescent" }, "20")).resolves.toMatchObject({ conversationId: "50" });
    await expect(startConversation({ id: "1", role: "adolescent_cancer" }, "20")).resolves.toMatchObject({ conversationId: "50" });
  });

  function parentMembership() {
    userFindByPk.mockResolvedValue(parent);
    memberFindOne.mockResolvedValue({ update: vi.fn() });
    memberFindAll.mockResolvedValue([
      { userId: 20, conversationId: 50, User: parent },
      { userId: 1, conversationId: 50, User: { id: 1, role: "adolescent" } }
    ]);
  }

  it("rechecks the current relationship for reading, sending, uploading and media access", async () => {
    parentMembership();
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    messageFindAll.mockResolvedValue([]);
    await expect(listMessages("20", "50")).resolves.toEqual([]);
    expect(profileFindOne).toHaveBeenLastCalledWith({ where: { userId: 1 }, attributes: ["parentWhatsapp"] });
    for (const profile of [null, { parentWhatsapp: null }, { parentWhatsapp: "6289999999999" }]) {
      profileFindOne.mockResolvedValue(profile);
      await expect(listMessages("20", "50")).rejects.toMatchObject({ status: 404 });
      await expect(sendMessage("20", "50", "hidden")).rejects.toMatchObject({ status: 404 });
      await expect(sendMediaMessage("20", "50", "audio/webm", new PassThrough())).rejects.toMatchObject({ status: 404 });
      await expect(getMessageMedia("20", "50", "9")).rejects.toMatchObject({ status: 404 });
    }
    expect(messageFindAll).toHaveBeenCalledTimes(1);
    expect(messageFindOne).not.toHaveBeenCalled();
  });

  it("denies inactive, phone-less, non-patient and group memberships", async () => {
    parentMembership();
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    for (const user of [{ ...parent, status: "inactive" }, { ...parent, whatsapp: null }]) {
      userFindByPk.mockResolvedValue(user);
      await expect(listMessages("20", "50")).rejects.toMatchObject({ status: 404 });
    }
    userFindByPk.mockResolvedValue(parent);
    for (const members of [
      [{ userId: 20, User: parent }, { userId: 2, User: { role: "psychiatric_nurse" } }],
      [{ userId: 20, User: parent }, { userId: 1, User: { role: "adolescent" } }, { userId: 2, User: { role: "adolescent_cancer" } }]
    ]) {
      memberFindAll.mockResolvedValue(members);
      await expect(listMessages("20", "50")).rejects.toMatchObject({ status: 404 });
    }
  });

  it("keeps valid conversation previews and revokes access after an admin changes the parent phone", async () => {
    parentMembership();
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    memberFindAll.mockResolvedValueOnce([{ conversationId: 50, joinedAt: new Date(), lastReadAt: null }]);
    conversationFindAll.mockResolvedValue([{ id: 50, createdAt: new Date(), subject: null }]);
    messageFindAll.mockResolvedValue([]);
    expect((await listMyConversations("20")).map((conversation) => conversation.id)).toEqual([50]);
    userFindByPk.mockResolvedValue({ ...parent, whatsapp: "6289999999999" });
    await expect(listMessages("20", "50")).rejects.toMatchObject({ status: 404 });
  });

  it("omits stale conversation previews before querying any messages", async () => {
    parentMembership();
    memberFindAll.mockResolvedValueOnce([{ conversationId: 50 }]);
    profileFindOne.mockResolvedValue({ parentWhatsapp: "6289999999999" });
    await expect(listMyConversations("20")).resolves.toEqual([]);
    expect(messageFindAll).not.toHaveBeenCalled();
    expect(conversationFindAll).not.toHaveBeenCalled();
  });

  it("rejects missing phones and duplicate parent accounts, including inactive duplicates", async () => {
    profileFindOne.mockResolvedValue(null);
    await expect(startParentProfileConversation("1")).rejects.toMatchObject({ code: "PARENT_WHATSAPP_REQUIRED" });
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    userFindAll.mockResolvedValue([parent, { ...parent, id: 21, status: "inactive" }]);
    await expect(startParentProfileConversation("1")).rejects.toMatchObject({ code: "PARENT_PHONE_AMBIGUOUS" });
    expect(userFindAll).toHaveBeenCalledWith({ where: { role: "parent", whatsapp: phone }, limit: 2 });
    expect(userFindOrCreate).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each([
    { role: "admin", status: "active", whatsapp: phone },
    { role: "parent", status: "inactive", whatsapp: phone },
    { role: "parent", status: "active", whatsapp: "6289999999999" },
    { role: "parent", status: "active", whatsapp: null }
  ])("rejects a synthetic email collision with incompatible account %j", async (account) => {
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    userFindAll.mockResolvedValue([]);
    userFindOrCreate.mockResolvedValue([{ id: 20, ...account }, false]);
    await expect(startParentProfileConversation("1")).rejects.toMatchObject({ code: "PARENT_ACCOUNT_INVALID" });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("does not replace an inactive parent with a synthetic account", async () => {
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    userFindAll.mockResolvedValue([{ ...parent, status: "inactive" }]);
    await expect(startParentProfileConversation("1")).rejects.toMatchObject({ code: "PARENT_ACCOUNT_INVALID" });
    expect(userFindOrCreate).not.toHaveBeenCalled();
  });

  it("creates a parent with a valid Argon2id random password and reuses a valid fallback", async () => {
    profileFindOne.mockResolvedValue({ parentWhatsapp: phone });
    userFindAll.mockResolvedValue([]);
    userFindOrCreate.mockResolvedValue([parent, true]);
    await expect(startParentProfileConversation("1")).resolves.toMatchObject({ conversationId: "50" });
    const hash = userFindOrCreate.mock.calls[0][0].defaults.passwordHash;
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(argon2.verify(hash, "ChangeMe123!")).resolves.toBe(false);
    userFindOrCreate.mockResolvedValue([parent, false]);
    await expect(startParentProfileConversation("1")).resolves.toMatchObject({ conversationId: "50" });
    userFindAll.mockResolvedValue([parent]);
    userFindOrCreate.mockClear();
    await expect(startParentProfileConversation("1")).resolves.toMatchObject({ conversationId: "50" });
    expect(userFindOrCreate).not.toHaveBeenCalled();
  });
});
