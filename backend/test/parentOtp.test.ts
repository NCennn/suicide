import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { createHmac } from "node:crypto";
import { Op } from "sequelize";

const env = { jwtSecret: "parent-otp-test-secret-at-least-32-characters", jwtExpiresIn: "1h", whatsappWorkerToken: "test-worker", googleClientId: "test-google-client" };
const userFindAll = vi.fn();
const userFindByPk = vi.fn();
const userFindOne = vi.fn();
const otpFindOne = vi.fn();
const otpFindAll = vi.fn();
const otpFindByPk = vi.fn();
const otpCreate = vi.fn();
const transaction = vi.fn();
const writeAudit = vi.fn();
const verifyPassword = vi.fn();
const verifyGoogleIdToken = vi.fn();
const sendPasswordResetEmail = vi.fn();
vi.mock("../src/config/env.js", () => ({ env }));
vi.mock("../src/models/index.js", () => ({
  User: { findAll: userFindAll, findByPk: userFindByPk, findOne: userFindOne },
  ParentLoginOtp: { findOne: otpFindOne, findAll: otpFindAll, findByPk: otpFindByPk, create: otpCreate },
  PasswordResetToken: {}, PatientProfile: {}, sequelize: { transaction }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit }));
vi.mock("argon2", () => ({ default: { verify: verifyPassword } }));
vi.mock("../src/services/googleIdToken.js", () => ({ verifyGoogleIdToken }));
vi.mock("../src/services/emailService.js", () => ({ sendPasswordResetEmail }));

const { requestParentOtp, verifyParentOtp, pendingParentOtps, recordParentOtpDelivery } = await import("../src/services/parentOtpService.js");
const { login, loginWithGoogle, requestPasswordReset, resetPassword } = await import("../src/services/authService.js");

type OtpValues = {
  id: number; userId: number; phone: string; nonce: string | null;
  requestedAt: Date; expiresAt: Date; lockedUntil: Date | null;
  attempts: number; deliveryAttempts: number; sentAt: Date | null;
};
type Transaction = { LOCK: { UPDATE: string }; state: "active" | "committed" | "rolled-back" };
const phone = "6280000000001";
const invalid = { status: 400, code: "INVALID_OTP" };
let row: (OtpValues & { update: ReturnType<typeof vi.fn> }) | null;
let parent: ReturnType<typeof makeParent>;
let transactions: Transaction[];
let tail: Promise<void>;

function makeParent() {
  const user = { id: 7, role: "parent", status: "active", whatsapp: phone, email: "parent@example.test", fullName: "Test Parent", passwordHash: "test-hash", mustChangePassword: true, tutorialSeen: false,
    update: vi.fn(async (values: object) => Object.assign(user, values)) };
  return user;
}
function makeRow(values: Partial<OtpValues> = {}) {
  const result = { id: 11, userId: 7, phone, nonce: "a".repeat(64), requestedAt: new Date(), expiresAt: new Date(Date.now() + 300_000), lockedUntil: null, attempts: 0, deliveryAttempts: 0, sentAt: null, ...values,
    update: vi.fn(async (changes: Partial<OtpValues>) => Object.assign(result, changes)) };
  return result;
}
async function queuedCode() {
  const messages = await pendingParentOtps();
  expect(messages).toHaveLength(1);
  const match = messages[0].body.match(/: (\d{6})\./);
  expect(match).not.toBeNull();
  return match![1];
}
function wrongCode(code: string) { return code === "000000" ? "000001" : "000000"; }

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-04T00:00:00Z"));
  env.whatsappWorkerToken = "test-worker";
  parent = makeParent();
  row = null;
  transactions = [];
  tail = Promise.resolve();
  userFindAll.mockImplementation(async ({ where }: { where: { whatsapp: string; role: string } }) =>
    parent.whatsapp === where.whatsapp && parent.role === where.role ? [parent] : []);
  userFindByPk.mockImplementation(async () => parent);
  userFindOne.mockImplementation(async () => parent);
  otpFindOne.mockImplementation(async () => row);
  otpFindByPk.mockImplementation(async (id: number) => row?.id === id ? row : null);
  otpFindAll.mockImplementation(async () => row ? [row] : []);
  otpCreate.mockImplementation(async (values: Partial<OtpValues>) => { row = makeRow(values); return row; });
  // Roll back writes on callback errors; the mutex models SELECT FOR UPDATE serialization.
  transaction.mockImplementation(async (callback: (tx: Transaction) => Promise<unknown>) => {
    const previous = tail;
    let release!: () => void;
    tail = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    const tx: Transaction = { LOCK: { UPDATE: "UPDATE" }, state: "active" };
    transactions.push(tx);
    const previousRow = row;
    const rowSnapshot = row ? { ...row } : null;
    const parentSnapshot = { ...parent };
    try {
      const result = await callback(tx);
      tx.state = "committed";
      return result;
    } catch (error) {
      row = previousRow;
      if (row && rowSnapshot) Object.assign(row, rowSnapshot);
      Object.assign(parent, parentSnapshot);
      tx.state = "rolled-back";
      throw error;
    } finally { release(); }
  });
});
afterEach(() => vi.useRealTimers());

describe("parent OTP requests", () => {
  it.each(["unknown", "inactive", "duplicate"])("rejects %s parent numbers without queueing an OTP", async (kind) => {
    userFindAll.mockResolvedValue(kind === "unknown" ? [] : kind === "inactive" ? [{ ...parent, status: "inactive" }] : [parent, { ...parent, id: 8 }]);
    await expect(requestParentOtp(phone)).rejects.toMatchObject({ status: 400, code: "PARENT_PHONE_NOT_REGISTERED", message: "Nomor WhatsApp tidak terdaftar sebagai orang tua." });
    expect(otpCreate).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(row).toBeNull();
  });

  it("requires a configured worker token before looking up any account", async () => {
    env.whatsappWorkerToken = "";
    await expect(requestParentOtp(phone)).rejects.toMatchObject({ status: 503, code: "WHATSAPP_UNAVAILABLE" });
    expect(userFindAll).not.toHaveBeenCalled();
    expect(otpCreate).not.toHaveBeenCalled();
  });

  it("stores only a nonce and challenge metadata, never the plaintext code", async () => {
    await requestParentOtp(phone);
    const code = await queuedCode();
    const values = otpCreate.mock.calls[0][0];
    expect(Object.keys(values).sort()).toEqual(["userId", "phone", "nonce", "requestedAt", "expiresAt", "sentAt", "deliveryAttempts", "attempts", "lockedUntil"].sort());
    expect(values).toMatchObject({ userId: 7, phone, nonce: expect.stringMatching(/^[a-f0-9]{64}$/), attempts: 0, sentAt: null });
    expect(Object.values(values)).not.toContain(code);
    expect(values.expiresAt.getTime() - values.requestedAt.getTime()).toBe(300_000);
    expect(userFindByPk).toHaveBeenCalledWith(7, { transaction: transactions[0], lock: "UPDATE" });
    expect(otpFindOne).toHaveBeenCalledWith({ where: { userId: 7 }, transaction: transactions[0], lock: "UPDATE" });
  });

  it("enforces cooldown, then rotates the code without resetting failed attempts", async () => {
    await requestParentOtp(phone);
    const code = await queuedCode();
    const nonce = row!.nonce;
    await expect(verifyParentOtp(phone, wrongCode(code))).rejects.toMatchObject(invalid);
    vi.advanceTimersByTime(59_999);
    await requestParentOtp(phone);
    expect(row!.nonce).toBe(nonce);
    expect(row!.attempts).toBe(1);
    vi.advanceTimersByTime(1);
    await requestParentOtp(phone);
    expect(row!.nonce).not.toBe(nonce);
    expect(row!.attempts).toBe(1);
    expect(row!.sentAt).toBeNull();
    await expect(verifyParentOtp(phone, code)).rejects.toMatchObject(invalid);
    await expect(verifyParentOtp(phone, await queuedCode())).resolves.toHaveProperty("token");
    expect(otpCreate).toHaveBeenCalledTimes(1);
  });

  it.each(["status", "role", "phone", "deleted"])("rechecks %s under the transaction lock before creating a challenge", async (change) => {
    userFindByPk.mockResolvedValue(change === "deleted" ? null : { ...parent, ...(change === "status" ? { status: "inactive" } : change === "role" ? { role: "patient" } : { whatsapp: "6280000000002" }) });
    await expect(requestParentOtp(phone)).rejects.toMatchObject({ code: "PARENT_PHONE_NOT_REGISTERED" });
    expect(otpCreate).not.toHaveBeenCalled();
  });
});

describe("parent OTP verification", () => {
  it("returns a signed parent JWT, clears the password-change flag and consumes exactly once", async () => {
    await requestParentOtp(phone);
    const code = await queuedCode();
    const result = await verifyParentOtp(phone, code);
    const parentPhone = createHmac("sha256", env.jwtSecret).update(`parent-session:v1:${phone}`).digest("hex");
    expect(jwt.verify(result.token, env.jwtSecret)).toMatchObject({ sub: "7", role: "parent", parentPhone, exp: Math.floor(Date.now() / 1000) + 3600 });
    expect(result.user).not.toHaveProperty("parentPhone");
    expect(result.user).toMatchObject({ id: "7", role: "parent", mustChangePassword: false });
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(row).toMatchObject({ nonce: null, attempts: 0, lockedUntil: null });
    expect(parent.update).toHaveBeenCalledWith({ mustChangePassword: false }, { transaction: transactions[1] });
    expect(writeAudit).toHaveBeenCalledWith({ actorUserId: 7, action: "auth.login.parent_otp", targetType: "user", targetId: 7 });
    await expect(verifyParentOtp(phone, code)).rejects.toMatchObject(invalid);
    expect(parent.update).toHaveBeenCalledTimes(1);
    expect(writeAudit).toHaveBeenCalledTimes(1);
  });

  it("commits each failure and preserves lockout through resend until the lock expires", async () => {
    await requestParentOtp(phone);
    const code = await queuedCode();
    for (let attempt = 1; attempt <= 5; attempt++) {
      await expect(verifyParentOtp(phone, wrongCode(code))).rejects.toMatchObject(invalid);
      expect(row!.attempts).toBe(attempt);
      expect(transactions.at(-1)!.state).toBe("committed");
    }
    expect(row!.nonce).toBeNull();
    expect(row!.lockedUntil).toEqual(new Date(Date.now() + 900_000));
    vi.advanceTimersByTime(899_999);
    await requestParentOtp(phone);
    await expect(verifyParentOtp(phone, code)).rejects.toMatchObject(invalid);
    expect(row!.attempts).toBe(5);
    expect(row!.nonce).toBeNull();
    vi.advanceTimersByTime(1);
    await requestParentOtp(phone);
    expect(row).toMatchObject({ attempts: 0, lockedUntil: null, nonce: expect.any(String) });
    await expect(verifyParentOtp(phone, await queuedCode())).resolves.toHaveProperty("token");
  });

  it.each(["expired", "wrong phone", "inactive", "unknown", "duplicate", "missing challenge", "changed account"])("rejects %s without consuming the challenge or auditing login", async (kind) => {
    await requestParentOtp(phone);
    const code = await queuedCode();
    const update = row!.update;
    if (kind === "expired") vi.advanceTimersByTime(300_000);
    if (kind === "inactive") parent.status = "inactive";
    if (kind === "unknown") userFindAll.mockResolvedValue([]);
    if (kind === "duplicate") userFindAll.mockResolvedValue([parent, { ...parent, id: 8 }]);
    if (kind === "missing challenge") row = null;
    if (kind === "changed account") userFindByPk.mockResolvedValue({ ...parent, whatsapp: "6280000000002" });
    await expect(verifyParentOtp(kind === "wrong phone" ? "6280000000002" : phone, code)).rejects.toMatchObject(invalid);
    expect(update).not.toHaveBeenCalled();
    expect(parent.update).not.toHaveBeenCalled();
    expect(writeAudit).not.toHaveBeenCalled();
  });

  it("rejects a stored challenge belonging to a different phone", async () => {
    row = makeRow({ phone: "6280000000002" });
    await expect(verifyParentOtp(phone, "123456")).rejects.toMatchObject(invalid);
    expect(row.update).not.toHaveBeenCalled();
  });

  it.each(["", "1", "12345", "1234567", "abcdef", "１２３４５６", "12345\n", " 123456"])("rejects malformed code %j before database or timing-safe comparison", async (code) => {
    await expect(verifyParentOtp(phone, code)).rejects.toMatchObject(invalid);
    expect(userFindAll).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it("serializes concurrent verification so only one request gets a JWT", async () => {
    await requestParentOtp(phone);
    const code = await queuedCode();
    const results = await Promise.allSettled([verifyParentOtp(phone, code), verifyParentOtp(phone, code)]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({ reason: invalid });
    expect(parent.update).toHaveBeenCalledTimes(1);
    expect(writeAudit).toHaveBeenCalledTimes(1);
    expect(transactions.every((tx) => tx.state === "committed")).toBe(true);
    expect(otpFindOne.mock.calls.slice(1).map((call) => call[0].lock)).toEqual(["UPDATE", "UPDATE"]);
  });
});

describe("parent OTP worker queue", () => {
  it("queries only live, unsent challenges below the delivery limit, oldest first", async () => {
    await pendingParentOtps();
    expect(otpFindAll).toHaveBeenCalledWith({ where: { nonce: { [Op.ne]: null }, sentAt: null, expiresAt: { [Op.gt]: new Date() }, deliveryAttempts: { [Op.lt]: 5 } }, order: [["requestedAt", "ASC"]], limit: 10 });
  });

  it("includes only an unambiguous active parent matching the challenge user", async () => {
    const rows = Array.from({ length: 5 }, (_, index) => makeRow({ id: index + 1, userId: index + 7, phone: `628000000000${index + 1}` }));
    otpFindAll.mockResolvedValue(rows);
    userFindAll.mockImplementation(async ({ where }: { where: { whatsapp: string } }) => {
      const index = rows.findIndex((item) => item.phone === where.whatsapp);
      return index === 0 ? [parent] : index === 1 ? [{ ...parent, id: 8, status: "inactive" }] : index === 2 ? [] : index === 3 ? [{ ...parent, id: 10 }, { ...parent, id: 12 }] : [{ ...parent, id: 99 }];
    });
    const messages = await pendingParentOtps();
    expect(messages).toEqual([expect.objectContaining({ id: 1, generation: rows[0].nonce, to: phone, expiresAt: rows[0].expiresAt, body: expect.stringMatching(/\d{6}/) })]);
    expect(userFindAll).toHaveBeenCalledTimes(5);
    expect(userFindAll).toHaveBeenCalledWith({ where: { whatsapp: phone, role: "parent" }, limit: 2 });
  });

  it.each([true, false])("ignores stale generation acknowledgement (sent=%s) after resend", async (sent) => {
    await requestParentOtp(phone);
    const oldGeneration = row!.nonce!;
    vi.advanceTimersByTime(60_000);
    await requestParentOtp(phone);
    const newGeneration = row!.nonce;
    row!.update.mockClear();
    await recordParentOtpDelivery(11, oldGeneration, sent);
    expect(row!.nonce).toBe(newGeneration);
    expect(row!.update).not.toHaveBeenCalled();
    expect(row).toMatchObject({ sentAt: null, deliveryAttempts: 0 });
    expect(otpFindByPk).toHaveBeenLastCalledWith(11, { transaction: transactions.at(-1), lock: "UPDATE" });
  });

  it("records current-generation failures and success, ignoring duplicate acknowledgements", async () => {
    row = makeRow();
    const generation = row.nonce!;
    await recordParentOtpDelivery(11, generation, false);
    expect(row.deliveryAttempts).toBe(1);
    await recordParentOtpDelivery(11, generation, true);
    expect(row.sentAt).toEqual(new Date());
    await recordParentOtpDelivery(11, generation, false);
    await recordParentOtpDelivery(11, generation, true);
    expect(row.update).toHaveBeenCalledTimes(2);
    expect(row.deliveryAttempts).toBe(1);
  });

  it.each(["expired", "consumed", "missing"])("ignores delivery acknowledgement for %s challenge", async (kind) => {
    row = makeRow();
    const generation = row.nonce!;
    const update = row.update;
    if (kind === "expired") row.expiresAt = new Date();
    if (kind === "consumed") row.nonce = null;
    if (kind === "missing") row = null;
    await recordParentOtpDelivery(11, generation, true);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("parents cannot bypass OTP through other authentication services", () => {
  it("rejects password login even with a valid password", async () => {
    verifyPassword.mockResolvedValue(true);
    await expect(login({ email: parent.email, password: "test-password" })).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
    expect(verifyPassword).not.toHaveBeenCalled();
    expect(writeAudit).not.toHaveBeenCalled();
  });

  it("rejects Google login even with a verified matching identity", async () => {
    verifyGoogleIdToken.mockResolvedValue({ email: parent.email, fullName: parent.fullName });
    await expect(loginWithGoogle("test-credential")).rejects.toMatchObject({ status: 403, code: "PARENT_OTP_REQUIRED" });
    expect(verifyGoogleIdToken).toHaveBeenCalledWith("test-credential", env.googleClientId);
    expect(writeAudit).not.toHaveBeenCalled();
  });

  it("does not send a password reset email or allow resetting a parent's password", async () => {
    await expect(requestPasswordReset(parent.email)).resolves.toMatchObject({ sent: true });
    await expect(resetPassword({ email: parent.email, code: "123456", newPassword: "test-password" })).rejects.toMatchObject({ status: 400, code: "INVALID_RESET_CODE" });
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(parent.update).not.toHaveBeenCalled();
  });
});
