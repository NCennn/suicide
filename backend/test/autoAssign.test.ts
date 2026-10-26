import { beforeEach, describe, expect, it, vi } from "vitest";

const assignmentFindAll = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindOne = vi.fn();
const userFindAll = vi.fn();
const userFindByPk = vi.fn();
const flowFindAll = vi.fn();
const transaction = vi.fn();
const outboxCreate = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { findAll: assignmentFindAll, count: assignmentCount, findOne: assignmentFindOne, create: vi.fn(async () => ({ id: 1 })) },
  ConsultationFlow: { findAll: flowFindAll },
  Conversation: { create: vi.fn(async () => ({ id: 9 })) },
  ConversationMember: { findAll: vi.fn(async () => []), bulkCreate: vi.fn() },
  Message: {},
  Notification: { bulkCreate: vi.fn() },
  User: { findAll: userFindAll, findByPk: userFindByPk },
  WhatsappOutbox: { create: outboxCreate },
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { assignLecturerByPhone, autoAssignByRole, createAssignment } = await import("../src/services/collaborationService.js");

beforeEach(() => {
  vi.clearAllMocks();
  assignmentFindOne.mockResolvedValue(null);
  transaction.mockResolvedValue({ assignment: { id: 1 }, conversationId: "9" });
  userFindByPk.mockImplementation(async (id: string) =>
    String(id) === "1" ? { id: 1, role: "patient", status: "active" } : { id: Number(id), role: "psychologist", status: "active" }
  );
});

describe("autoAssignByRole", () => {
  it("assigns the active professional with the fewest active assignments", async () => {
    assignmentFindAll.mockResolvedValue([]);
    userFindAll.mockResolvedValue([{ id: 10 }, { id: 11 }]);
    assignmentCount.mockImplementation(async ({ where }: { where: { professionalId: number } }) => (where.professionalId === 10 ? 3 : 1));
    await expect(autoAssignByRole("1", "psychologist", "test")).resolves.toMatchObject({ conversationId: "9" });
    expect(userFindByPk).toHaveBeenCalledWith("11");
  });

  it("does nothing when the patient already has a professional of that role", async () => {
    assignmentFindAll.mockResolvedValue([{ professional: { role: "psychologist" } }]);
    await expect(autoAssignByRole("1", "psychologist", "test")).resolves.toBeNull();
    expect(transaction).not.toHaveBeenCalled();
  });

  it("does nothing when no professional of that role is active", async () => {
    assignmentFindAll.mockResolvedValue([]);
    userFindAll.mockResolvedValue([]);
    await expect(autoAssignByRole("1", "lecturer", "test")).resolves.toBeNull();
    expect(transaction).not.toHaveBeenCalled();
  });
});

describe("lecturer chosen by phone number after the test", () => {
  beforeEach(() => {
    flowFindAll.mockResolvedValue([]);
    userFindByPk.mockImplementation(async (id: string) => ({ id: Number(id), role: String(id) === "1" ? "patient" : "lecturer", status: "active" }));
  });

  it("assigns the active lecturer who uses that number and returns the chat to open", async () => {
    userFindAll.mockResolvedValue([{ id: 20 }]);
    await expect(assignLecturerByPhone("1", "6281234567890")).resolves.toEqual({ conversationId: "9" });
    expect(userFindAll).toHaveBeenCalledWith(expect.objectContaining({ where: { role: "lecturer", status: "active", whatsapp: "6281234567890" } }));
    expect(userFindByPk).toHaveBeenCalledWith("20");
  });

  it("reopens the existing chat when the patient is already assigned to that lecturer", async () => {
    userFindAll.mockResolvedValue([{ id: 20 }]);
    assignmentFindOne.mockResolvedValue({ conversationId: 33 });
    await expect(assignLecturerByPhone("1", "6281234567890")).resolves.toEqual({ conversationId: "33" });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("assigns nobody for a number no active lecturer uses, or one shared by two lecturers", async () => {
    userFindAll.mockResolvedValue([]);
    await expect(assignLecturerByPhone("1", "6281234567890")).rejects.toMatchObject({ status: 404, code: "LECTURER_NOT_FOUND" });
    userFindAll.mockResolvedValue([{ id: 20 }, { id: 21 }]);
    await expect(assignLecturerByPhone("1", "6281234567890")).rejects.toMatchObject({ status: 409, code: "LECTURER_PHONE_AMBIGUOUS" });
    expect(transaction).not.toHaveBeenCalled();
  });
});

describe("admin assignments", () => {
  it("does not let an admin assign a psychologist before the lecturer's referral", async () => {
    flowFindAll.mockResolvedValue([{ patientId: 1, status: "with_lecturer", recommendedAt: null }]);
    await expect(createAssignment("99", "1", "10")).rejects.toMatchObject({ status: 409, code: "PATIENT_NOT_REFERRED" });
    expect(transaction).not.toHaveBeenCalled();

    flowFindAll.mockResolvedValue([{ patientId: 1, status: "with_psychologist", recommendedAt: new Date() }]);
    await expect(createAssignment("99", "1", "10")).resolves.toMatchObject({ conversationId: "9" });
  });

  it("queues a WhatsApp notice without patient data only when the professional has a number", async () => {
    transaction.mockImplementation((callback: (transaction: object) => unknown) => callback({}));
    flowFindAll.mockResolvedValue([]);
    userFindByPk.mockImplementation(async (id: string) =>
      String(id) === "1" ? { id: 1, role: "patient", status: "active" } : { id: Number(id), role: "lecturer", status: "active", whatsapp: String(id) === "20" ? "6281400000000" : null }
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

  it("still lets an admin assign a lecturer at any time", async () => {
    userFindByPk.mockImplementation(async (id: string) => ({ id: Number(id), role: String(id) === "1" ? "patient" : "lecturer", status: "active" }));
    flowFindAll.mockResolvedValue([]);
    await expect(createAssignment("99", "1", "20")).resolves.toMatchObject({ conversationId: "9" });
  });
});
