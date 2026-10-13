import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindByPk = vi.fn();
const assignmentCount = vi.fn();
const memberFindAll = vi.fn();
const transaction = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { count: assignmentCount },
  Conversation: {},
  ConversationMember: { findAll: memberFindAll, count: vi.fn() },
  Message: {},
  Notification: {},
  User: { findByPk: userFindByPk },
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { startConversation } = await import("../src/services/collaborationService.js");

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
