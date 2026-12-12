import argon2 from "argon2";
import express, { type NextFunction, type Request, type Response } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Role } from "../src/models/index.js";

vi.hoisted(() => {
  process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
  process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters-long";
});

const userFindByPk = vi.fn();
const userFindAll = vi.fn();
const videoFindAll = vi.fn();
const statusChangeFindAll = vi.fn();
const writeAudit = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { findOne: vi.fn(), findAll: vi.fn() },
  DepressionStatusChange: { findAll: statusChangeFindAll, create: vi.fn() },
  FollowUpNote: { findAll: vi.fn().mockResolvedValue([]) },
  PatientProfile: { findOne: vi.fn(), findAll: vi.fn().mockResolvedValue([]) },
  User: { findByPk: userFindByPk, findAll: userFindAll, findOne: vi.fn(), create: vi.fn() },
  VideoSession: { findAll: videoFindAll, findOne: vi.fn() },
  sequelize: { transaction: (callback: (tx: object) => unknown) => callback({}) }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit }));
vi.mock("../src/services/googleIdToken.js", () => ({ verifyGoogleIdToken: vi.fn() }));
vi.mock("../src/services/screeningWhatsappService.js", () => ({ enqueueScreeningWhatsapp: vi.fn() }));
vi.mock("../src/middleware/authenticate.js", () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.user = { id: "1", role: req.header("x-role") as Role };
    next();
  }
}));

const { decryptPassword, encryptPassword } = await import("../src/services/passwordVault.js");
const { validateAdminPasswordInput } = await import("../src/validators/authValidators.js");
const { adminUpdateUserPassword, getUserPasswordForAdmin } = await import("../src/services/authService.js");
const { listAllTestResults } = await import("../src/services/careService.js");
const { adminRoutes } = await import("../src/routes/adminRoutes.js");
const { errorHandler } = await import("../src/middleware/errorHandler.js");

const app = express();
app.use(express.json());
app.use(adminRoutes);
app.use(errorHandler);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("passwordVault", () => {
  it("encrypts and decrypts passwords with unique IVs", () => {
    const first = encryptPassword("RahasiaKuat123!");
    const second = encryptPassword("RahasiaKuat123!");
    expect(first).not.toBe(second);
    expect(first.startsWith("v1:")).toBe(true);
    expect(decryptPassword(first)).toBe("RahasiaKuat123!");
    expect(decryptPassword(second)).toBe("RahasiaKuat123!");
  });

  it("returns null for empty, malformed, or tampered ciphertexts", () => {
    const valid = encryptPassword("RahasiaKuat123!");
    const tampered = `${valid.slice(0, -2)}AA`;
    expect(decryptPassword(null)).toBeNull();
    expect(decryptPassword("")).toBeNull();
    expect(decryptPassword("bad-format")).toBeNull();
    expect(decryptPassword("v2:a:b:c")).toBeNull();
    expect(decryptPassword(tampered)).toBeNull();
  });
});

describe("validateAdminPasswordInput", () => {
  it("rejects short, whitespace-only, or non-string passwords", () => {
    expect(() => validateAdminPasswordInput(null)).toThrow("Request body is invalid");
    expect(() => validateAdminPasswordInput({ newPassword: "short" })).toThrow("Password must be at least 12 characters");
    expect(() => validateAdminPasswordInput({ newPassword: "            " })).toThrow("Password must be at least 12 characters");
    expect(() => validateAdminPasswordInput({ newPassword: 123456789012 })).toThrow("Password must be at least 12 characters");
  });

  it("accepts valid 12+ character passwords verbatim", () => {
    expect(validateAdminPasswordInput({ newPassword: " PassKuat1234 " })).toEqual({ newPassword: " PassKuat1234 " });
  });
});

describe("admin password management service", () => {
  it("returns decrypted password for non-admin users and logs audit without secret", async () => {
    userFindByPk.mockResolvedValue({
      id: "10",
      role: "adolescent",
      passwordEncrypted: encryptPassword("PasienRahasia123!")
    });
    const result = await getUserPasswordForAdmin("1", "10");
    expect(result).toEqual({ id: "10", password: "PasienRahasia123!" });
    expect(writeAudit).toHaveBeenCalledWith({
      actorUserId: "1",
      action: "admin.user.password_viewed",
      targetType: "user",
      targetId: "10"
    });
  });

  it("returns null when no encrypted password is stored", async () => {
    userFindByPk.mockResolvedValue({ id: "11", role: "psychologist", passwordEncrypted: null });
    await expect(getUserPasswordForAdmin("1", "11")).resolves.toEqual({ id: "11", password: null });
  });

  it("refuses viewing or changing password of admin accounts", async () => {
    userFindByPk.mockResolvedValue({ id: "2", role: "admin", passwordEncrypted: null });
    await expect(getUserPasswordForAdmin("1", "2")).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    await expect(adminUpdateUserPassword("1", "2", "NewAdminPass123!")).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });

  it("returns 404 when target user does not exist", async () => {
    userFindByPk.mockResolvedValue(null);
    await expect(getUserPasswordForAdmin("1", "999")).rejects.toMatchObject({ status: 404, code: "USER_NOT_FOUND" });
    await expect(adminUpdateUserPassword("1", "999", "NewPass123456!")).rejects.toMatchObject({ status: 404, code: "USER_NOT_FOUND" });
  });

  it("updates argon2id hash, encrypted copy, sets mustChangePassword=false, and audits safely", async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    userFindByPk.mockResolvedValue({ id: "15", role: "psychiatrist", update });
    const res = await adminUpdateUserPassword("1", "15", "PsikiaterBaru123!");
    expect(res).toEqual({ id: "15", hasStoredPassword: true });

    const updatedPayload = update.mock.calls[0][0] as {
      passwordHash: string;
      passwordEncrypted: string;
      mustChangePassword: boolean;
    };
    expect(updatedPayload.mustChangePassword).toBe(false);
    expect(await argon2.verify(updatedPayload.passwordHash, "PsikiaterBaru123!")).toBe(true);
    expect(decryptPassword(updatedPayload.passwordEncrypted)).toBe("PsikiaterBaru123!");
    expect(writeAudit).toHaveBeenCalledWith({
      actorUserId: "1",
      action: "admin.user.password_changed",
      targetType: "user",
      targetId: "15"
    });
  });
});

describe("listAllTestResults", () => {
  it("maps test results with PHQ-9 summary, simulation flag, and reviewed flag without leaking transcript or answers array", async () => {
    const recordedAt = new Date("2026-12-10T08:00:00.000Z");
    videoFindAll.mockResolvedValue([
      {
        id: 21,
        userId: 5,
        recordedAt,
        depressionStatus: "krisis",
        phq9: { version: "phq9-id-v1", answers: [2, 2, 2, 2, 2, 2, 2, 2, 1], totalScore: 17, submittedAt: "2026-12-10T08:05:00.000Z" },
        screeningReport: { results: [{ model: "multimodal-svm", prediction: "tidak_krisis" }], transcript: "rahasia transkrip" },
        User: { id: 5, fullName: "Alya", email: "alya@example.test" }
      },
      {
        id: 22,
        userId: 6,
        recordedAt,
        depressionStatus: null,
        phq9: null,
        screeningReport: {
          results: [{ model: "multimodal-svm", prediction: "krisis" }],
          simulation: { ruleVersion: "phq9-model-simulation-v1", phq9Score: 22, modelPrediction: "percobaan_bunuh_diri", prediction: "percobaan_bunuh_diri" }
        },
        User: { id: 6, fullName: "Budi", email: "budi@example.test" }
      }
    ]);
    statusChangeFindAll.mockResolvedValue([{ videoSessionId: 21 }]);

    const results = await listAllTestResults("1");
    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({
      id: "21",
      recordedAt,
      patient: { id: "5", fullName: "Alya", email: "alya@example.test" },
      depressionStatus: "krisis",
      initialPrediction: "tidak_krisis",
      phq9TotalScore: 17,
      phq9Question9Positive: true,
      reviewed: true
    });
    expect(results[1]).toEqual({
      id: "22",
      recordedAt,
      patient: { id: "6", fullName: "Budi", email: "budi@example.test" },
      depressionStatus: null,
      initialPrediction: "krisis",
      phq9TotalScore: null,
      phq9Question9Positive: false,
      reviewed: false,
      simulation: {
        ruleVersion: "phq9-model-simulation-v1",
        phq9Score: 22,
        modelPrediction: "percobaan_bunuh_diri",
        prediction: "percobaan_bunuh_diri"
      }
    });
    expect(JSON.stringify(results)).not.toContain("rahasia transkrip");
  });
});

describe("admin routes RBAC and headers", () => {
  it("forbids non-admin roles on admin password and test-results endpoints", async () => {
    for (const role of ["adolescent", "adolescent_cancer", "psychologist", "parent"]) {
      await request(app).get("/users/5/password").set("x-role", role).expect(403);
      await request(app).put("/users/5/password").set("x-role", role).send({ newPassword: "PasswordBaru123!" }).expect(403);
      await request(app).get("/test-results").set("x-role", role).expect(403);
    }
  });

  it("sets Cache-Control: no-store on GET /users/:userId/password and never leaks encrypted column in /users", async () => {
    userFindByPk.mockResolvedValue({
      id: "5",
      role: "adolescent",
      passwordEncrypted: encryptPassword("PasswordPasien123!")
    });
    const pwRes = await request(app).get("/users/5/password").set("x-role", "admin").expect(200);
    expect(pwRes.headers["cache-control"]).toBe("no-store");
    expect(pwRes.body.data).toEqual({ id: "5", password: "PasswordPasien123!" });

    userFindAll.mockResolvedValue([
      { id: 1, email: "admin@kalbu.test", fullName: "Admin", role: "admin", status: "active", whatsapp: null, passwordEncrypted: "should-not-expose", createdAt: new Date() },
      { id: 5, email: "pasien@kalbu.test", fullName: "Pasien", role: "adolescent", status: "active", whatsapp: null, passwordEncrypted: "v1:a:b:c", createdAt: new Date() }
    ]);
    const listRes = await request(app).get("/users").set("x-role", "admin").expect(200);
    expect(listRes.body.data.users).toEqual([
      expect.objectContaining({ id: "1", role: "admin", hasStoredPassword: false }),
      expect.objectContaining({ id: "5", role: "adolescent", hasStoredPassword: true })
    ]);
    expect(JSON.stringify(listRes.body)).not.toContain("passwordEncrypted");
    expect(JSON.stringify(listRes.body)).not.toContain("v1:a:b:c");
  });
});
