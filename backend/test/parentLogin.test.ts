import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findUsers: vi.fn(), findUser: vi.fn(), findOtp: vi.fn(), listOtps: vi.fn(), create: vi.fn(), update: vi.fn(), increment: vi.fn(), audit: vi.fn() }));
vi.mock("../src/models/index.js", () => ({
  User: { findAll: mocks.findUsers, findByPk: mocks.findUser },
  ParentLoginOtp: { findOne: mocks.findOtp, findAll: mocks.listOtps, create: mocks.create, update: mocks.update, increment: mocks.increment },
  sequelize: { transaction: (fn: (t: unknown) => unknown) => fn({ LOCK: { UPDATE: "UPDATE" } }) }
}));
vi.mock("../src/config/env.js", () => ({ env: { jwtSecret: "test-only-parent-otp-secret", whatsappWorkerToken: "worker-test" } }));
vi.mock("../src/services/authService.js", () => ({ signToken: () => "session-token", toSafeUser: (user: unknown) => user }));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: mocks.audit }));
import { parentOtpDelivery, pendingParentOtps, requestParentOtp, verifyParentOtp } from "../src/services/parentLoginService.js";
import { validateParentOtp, validateParentPhone } from "../src/validators/authValidators.js";

type Row = { userId: string; challengeId: string; phone: string; codeHash: string; codeCipher: string | null; requestedAt: Date; expiresAt: Date; attempts: number; consumed: boolean; update: ReturnType<typeof vi.fn> };
let row: Row;
let account: { id: string; role: string; status: string; whatsapp: string; mustChangePassword: boolean; update: ReturnType<typeof vi.fn> };
beforeEach(() => {
  vi.clearAllMocks();
  account = { id: "10", role: "parent", status: "active", whatsapp: "6281234567890", mustChangePassword: false, update: vi.fn(async (values) => Object.assign(account, values)) };
  mocks.findUsers.mockResolvedValue([account]);
  mocks.findUser.mockImplementation(async () => account);
  mocks.findOtp.mockImplementation(async () => row ?? null);
  row = undefined as unknown as Row;
  mocks.create.mockImplementation(async (values) => {
    row = { ...values, update: vi.fn(async (changes) => Object.assign(row, changes)) };
    return row;
  });
  mocks.listOtps.mockImplementation(async () => row ? [row] : []);
});
async function issued() {
  const result = await requestParentOtp(account.whatsapp);
  const [message] = await pendingParentOtps();
  const code = message.body.match(/: (\d{6})\./)![1];
  return { ...result, code };
}

describe("parent OTP login", () => {
  it("normalizes phone numbers and rejects invalid verification inputs", () => {
    expect(validateParentPhone({ phone: "0812-3456-7890" }).phone).toBe("6281234567890");
    expect(validateParentPhone({ phone: "+62 812 3456 7890" }).phone).toBe("6281234567890");
    for (const phone of [null, "", "12", "abc", {}]) expect(() => validateParentPhone({ phone })).toThrow();
    expect(() => validateParentOtp({ challengeId: "1", code: "123456" })).toThrow();
    expect(() => validateParentOtp({ challengeId: "8939b75a-7c3e-4ba4-9094-9a47cdad87bc", code: "12345a" })).toThrow();
  });
  it("encrypts the delivery payload, logs in once, and clears the encrypted code", async () => {
    const { challengeId, code } = await issued();
    expect(row.codeCipher).not.toContain(code);
    expect(row.codeHash).not.toBe(code);
    await expect(verifyParentOtp(challengeId, code)).resolves.toMatchObject({ token: "session-token", user: { role: "parent" } });
    expect(row.codeCipher).toBeNull();
    await expect(verifyParentOtp(challengeId, code)).rejects.toMatchObject({ status: 401 });
    expect(mocks.audit).toHaveBeenCalledTimes(1);
  });
  it("keeps the same public response shape for unknown and ambiguous numbers without issuing a code", async () => {
    for (const users of [[], [account, account]]) {
      mocks.findUsers.mockResolvedValue(users);
      const result = await requestParentOtp(account.whatsapp);
      expect(result.challengeId).toMatch(/^[0-9a-f-]{36}$/);
      expect(result.message).toContain("Jika nomor terdaftar");
      expect(mocks.create).not.toHaveBeenCalled();
    }
    expect(mocks.findUsers).toHaveBeenCalledWith(expect.objectContaining({ where: { whatsapp: account.whatsapp, role: "parent", status: "active" } }));
  });
  it("limits resend to once per minute and invalidates the previous challenge after resend", async () => {
    const first = await issued();
    await requestParentOtp(account.whatsapp);
    expect(row.challengeId).toBe(first.challengeId);
    row.requestedAt = new Date(Date.now() - 61000);
    await requestParentOtp(account.whatsapp);
    expect(row.challengeId).not.toBe(first.challengeId);
    await expect(verifyParentOtp(first.challengeId, first.code)).rejects.toMatchObject({ status: 401 });
  });
  it("commits failed attempts and rejects even the correct code after five failures", async () => {
    const { challengeId, code } = await issued();
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) await expect(verifyParentOtp(challengeId, wrong)).rejects.toMatchObject({ code: "INVALID_OTP" });
    expect(row.attempts).toBe(5);
    expect(row.codeCipher).toBeNull();
    await expect(verifyParentOtp(challengeId, code)).rejects.toMatchObject({ status: 401 });
  });
  it.each(["expired", "inactive", "other-role", "changed-phone"])("rejects %s accounts/challenges", async (reason) => {
    const { challengeId, code } = await issued();
    if (reason === "expired") row.expiresAt = new Date(Date.now() - 1);
    if (reason === "inactive") account.status = "inactive";
    if (reason === "other-role") account.role = "patient";
    if (reason === "changed-phone") account.whatsapp = "6281200000000";
    await expect(verifyParentOtp(challengeId, code)).rejects.toMatchObject({ status: 401 });
    expect(mocks.audit).not.toHaveBeenCalled();
  });
  it("replaces the temporary password after verified OTP authentication", async () => {
    account.mustChangePassword = true;
    const { challengeId, code } = await issued();
    await verifyParentOtp(challengeId, code);
    expect(account.update).toHaveBeenCalledWith(expect.objectContaining({ mustChangePassword: false, passwordHash: expect.stringContaining("$argon2id$") }), expect.anything());
  });
  it("does not send codes to accounts whose phone changed and uses challenge identity for delivery results", async () => {
    const { challengeId } = await issued();
    account.whatsapp = "6281200000000";
    expect(await pendingParentOtps()).toEqual([]);
    await parentOtpDelivery(challengeId, true);
    expect(mocks.update).toHaveBeenCalledWith({ codeCipher: null }, { where: { challengeId } });
    await parentOtpDelivery(challengeId, false);
    expect(mocks.increment).toHaveBeenCalledWith("deliveryAttempts", { where: { challengeId, consumed: false } });
  });
});
