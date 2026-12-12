import { beforeEach, describe, expect, it, vi } from "vitest";

const assignmentFindAll = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindOne = vi.fn();
const userFindAll = vi.fn();
const userFindByPk = vi.fn();
const transaction = vi.fn();
const outboxCreate = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { findAll: assignmentFindAll, count: assignmentCount, findOne: assignmentFindOne, create: vi.fn(async () => ({ id: 1 })) },
  Conversation: { create: vi.fn(async () => ({ id: 9 })) },
  ConversationMember: { findAll: vi.fn(async () => []), bulkCreate: vi.fn() },
  Message: {},
  Notification: { bulkCreate: vi.fn() },
  User: { findAll: userFindAll, findByPk: userFindByPk },
  WhatsappOutbox: { create: outboxCreate },
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { createAssignment } = await import("../src/services/collaborationService.js");

beforeEach(() => {
  vi.clearAllMocks();
  assignmentFindOne.mockResolvedValue(null);
  transaction.mockResolvedValue({ assignment: { id: 1 }, conversationId: "9" });
  userFindByPk.mockImplementation(async (id: string) =>
    String(id) === "1" ? { id: 1, role: "adolescent", status: "active" } : { id: Number(id), role: "psychologist", status: "active" }
  );
});

describe("admin assignments", () => {
  it("lets an admin assign any active clinical professional without referral gates", async () => {
    await expect(createAssignment("99", "1", "10")).resolves.toMatchObject({ conversationId: "9" });
    userFindByPk.mockImplementation(async (id: string) =>
      String(id) === "1" ? { id: 1, role: "adolescent_cancer", status: "active" } : { id: Number(id), role: "psychologist", status: "active" }
    );
    await expect(createAssignment("99", "1", "10")).resolves.toMatchObject({ conversationId: "9" });
  });

  it("rejects lecturer, external_psychologist, or non-professional targets", async () => {
    for (const invalidRole of ["lecturer", "external_psychologist"]) {
      userFindByPk.mockImplementation(async (id: string) =>
        String(id) === "1" ? { id: 1, role: "adolescent", status: "active" } : { id: Number(id), role: invalidRole, status: "active" }
      );
      await expect(createAssignment("99", "1", "20")).rejects.toMatchObject({ status: 400, code: "INVALID_ASSIGNMENT" });
    }
  });

  it("queues a WhatsApp notice without patient data only when the professional has a number", async () => {
    transaction.mockImplementation((callback: (transaction: object) => unknown) => callback({}));
    userFindByPk.mockImplementation(async (id: string) =>
      String(id) === "1"
        ? { id: 1, role: "adolescent", status: "active" }
        : { id: Number(id), role: "psychiatric_nurse", status: "active", whatsapp: String(id) === "20" ? "6281400000000" : null }
    );
    await createAssignment(null, "1", "20");
    expect(outboxCreate).toHaveBeenCalledWith(
      { toNumber: "6281400000000", recipient: "professional", kind: "new_patient", userId: 20, conversationId: 9 },
      { transaction: {} }
    );

    outboxCreate.mockClear();
    await createAssignment(null, "1", "21");
    expect(outboxCreate).not.toHaveBeenCalled();
  });
});
