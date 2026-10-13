import { beforeEach, describe, expect, it, vi } from "vitest";

const assignmentFindAll = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindOne = vi.fn();
const userFindAll = vi.fn();
const userFindByPk = vi.fn();
const transaction = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { findAll: assignmentFindAll, count: assignmentCount, findOne: assignmentFindOne },
  Conversation: {},
  ConversationMember: {},
  Message: {},
  Notification: {},
  User: { findAll: userFindAll, findByPk: userFindByPk },
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { autoAssignByRole } = await import("../src/services/collaborationService.js");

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
