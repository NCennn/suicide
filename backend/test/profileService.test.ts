import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindByPk = vi.fn();
const transaction = vi.fn();
const update = vi.fn();
vi.mock("../src/models/index.js", () => ({
  User: { findByPk: userFindByPk },
  PatientProfile: {},
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
const { updateProfile } = await import("../src/services/profileService.js");

beforeEach(() => {
  vi.resetAllMocks();
  transaction.mockImplementation(async (callback) => callback({}));
});

describe("parent profile identity", () => {
  it.each(["6281234567890", null])("blocks parent self phone updates (%s) before any write", async (whatsapp) => {
    userFindByPk.mockResolvedValue({ id: 20, role: "parent", status: "active", update });
    await expect(updateProfile("20", { whatsapp, fullName: "Changed" })).rejects.toMatchObject({ status: 403 });
    expect(transaction).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("allows parent name updates without changing their login phone", async () => {
    userFindByPk.mockResolvedValue({ id: 20, role: "parent", status: "active", whatsapp: "6281234567890", update });
    await updateProfile("20", { fullName: "Parent Name" });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({ fullName: "Parent Name" }, { transaction: {} });
  });

  it("keeps professional self phone updates working", async () => {
    userFindByPk.mockResolvedValue({ id: 10, role: "psychiatric_nurse", status: "active", update });
    await updateProfile("10", { whatsapp: "6281234567890" });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({ whatsapp: "6281234567890" }, { transaction: {} });
  });
});
