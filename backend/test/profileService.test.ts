import argon2 from "argon2";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
  process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters-long";
});

const userFindByPk = vi.fn();
const transaction = vi.fn();
const update = vi.fn();
vi.mock("../src/models/index.js", () => ({
  User: { findByPk: userFindByPk },
  PatientProfile: {},
  sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
const { changePassword, updateProfile } = await import("../src/services/profileService.js");
const { decryptPassword } = await import("../src/services/passwordVault.js");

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

describe("profile password sync with encrypted vault", () => {
  it.each(["adolescent", "adolescent_cancer"] as const)("stores encrypted copy when %s changes password and allows profile update", async (role) => {
    const oldHash = await argon2.hash("OldPassword123!", { type: argon2.argon2id });
    userFindByPk.mockResolvedValue({ id: 5, role, status: "active", passwordHash: oldHash, update });
    await changePassword("5", { currentPassword: "OldPassword123!", newPassword: "NewPassword1234!" });
    expect(update).toHaveBeenCalledTimes(1);
    const payload = update.mock.calls[0][0] as { passwordHash: string; passwordEncrypted: string | null; mustChangePassword: boolean };
    expect(payload.mustChangePassword).toBe(false);
    expect(await argon2.verify(payload.passwordHash, "NewPassword1234!")).toBe(true);
    expect(decryptPassword(payload.passwordEncrypted)).toBe("NewPassword1234!");
  });

  it("clears encrypted copy when admin changes password", async () => {
    const oldHash = await argon2.hash("OldAdminPass123!", { type: argon2.argon2id });
    userFindByPk.mockResolvedValue({ id: 1, role: "admin", status: "active", passwordHash: oldHash, update });
    await changePassword("1", { currentPassword: "OldAdminPass123!", newPassword: "NewAdminPass1234!" });
    const payload = update.mock.calls[0][0] as { passwordEncrypted: string | null };
    expect(payload.passwordEncrypted).toBeNull();
  });
});
