import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  profile: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
  transaction: vi.fn()
}));
vi.mock("../src/models/index.js", () => ({
  User: { findByPk: mocks.user },
  PatientProfile: { findOne: mocks.profile, findOrCreate: mocks.create },
  sequelize: { transaction: mocks.transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: mocks.audit }));

const { getProfile, updateProfile } = await import("../src/services/profileService.js");

beforeEach(() => {
  vi.resetAllMocks();
  mocks.transaction.mockImplementation(async (callback) => callback({}));
  mocks.user.mockResolvedValue({ id: "1", role: "patient", status: "active" });
});

describe("profile age and activity", () => {

  it("reads only the signed-in patient's profile and returns age and activity", async () => {
    mocks.profile.mockResolvedValue({ age: 21, activity: "Kuliah" });
    expect((await getProfile("1")).profile).toMatchObject({ age: 21, activity: "Kuliah" });
    expect(mocks.profile).toHaveBeenCalledWith({ where: { userId: "1" } });
  });

  it("saves age and activity on the signed-in patient's record and audits only field names", async () => {
    const record = { age: null, activity: null, update: mocks.update };
    mocks.update.mockImplementation(async (changes) => Object.assign(record, changes));
    mocks.create.mockResolvedValue([record]);
    expect((await updateProfile("1", { age: 21, activity: "Kuliah" })).profile).toMatchObject({ age: 21, activity: "Kuliah" });
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "1" } }));
    expect(mocks.update).toHaveBeenCalledWith({ age: 21, activity: "Kuliah" }, { transaction: {} });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ metadata: { fields: ["age", "activity"] } }));
    await expect(updateProfile("1", { age: null, activity: null })).rejects.toMatchObject({ status: 400 });
    expect(record).toMatchObject({ age: 21, activity: "Kuliah" });
  });

  it("requires missing profile values for legacy patients but allows partial updates to complete profiles", async () => {
    const record = { age: null as number | null, activity: null as string | null, update: mocks.update };
    mocks.create.mockResolvedValue([record]);
    await expect(updateProfile("1", {})).rejects.toMatchObject({ status: 400 });
    await expect(updateProfile("1", { age: 21 })).rejects.toMatchObject({ status: 400 });
    await expect(updateProfile("1", { activity: "Kuliah" })).rejects.toMatchObject({ status: 400 });
    record.age = 21;
    record.activity = "Kuliah";
    await expect(updateProfile("1", {})).resolves.toMatchObject({ profile: { age: 21, activity: "Kuliah" } });
  });

  it("rejects student profile fields for other roles", async () => {
    mocks.user.mockResolvedValue({ role: "lecturer", status: "active" });
    await expect(updateProfile("1", { age: 21 })).rejects.toMatchObject({ status: 403 });
    await expect(updateProfile("1", { activity: "Kuliah" })).rejects.toMatchObject({ status: 403 });
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("parent profile identity", () => {
  it.each(["6281234567890", null])("blocks parent self phone updates (%s) before any write", async (whatsapp) => {
    mocks.user.mockResolvedValue({ id: 20, role: "parent", status: "active", update: mocks.update });
    await expect(updateProfile("20", { whatsapp, fullName: "Changed" })).rejects.toMatchObject({ status: 403 });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("allows parent name updates without changing their login phone", async () => {
    mocks.user.mockResolvedValue({ id: 20, role: "parent", status: "active", whatsapp: "6281234567890", update: mocks.update });
    await updateProfile("20", { fullName: "Parent Name" });
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith({ fullName: "Parent Name" }, { transaction: {} });
  });

  it("keeps professional self phone updates working", async () => {
    mocks.user.mockResolvedValue({ id: 10, role: "lecturer", status: "active", update: mocks.update });
    await updateProfile("10", { whatsapp: "6281234567890" });
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith({ whatsapp: "6281234567890" }, { transaction: {} });
  });
});
