import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
  process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters-long";
  process.env.WHATSAPP_WORKER_TOKEN = "test-worker-token-that-is-at-least-32-characters";
});
vi.mock("../src/controllers/authController.js", () => {
  const noop = (_req: unknown, res: { sendStatus: (status: number) => void }) => res.sendStatus(204);
  return Object.fromEntries(["googleLogin", "loginUser", "logout", "me", "register"].map((name) => [name, noop]));
});
vi.mock("../src/controllers/whatsappOutboxController.js", () => ({
  deliveryResultController: vi.fn(), pendingMessagesController: vi.fn(), reportDataController: vi.fn(), reportPdfController: vi.fn()
}));
vi.mock("../src/services/parentOtpService.js", () => ({
  requestParentOtp: vi.fn().mockResolvedValue({ message: "generic", retryAfterSeconds: 60, expiresInSeconds: 300 }),
  verifyParentOtp: vi.fn().mockResolvedValue({ token: "test-token", user: { role: "parent" } }),
  pendingParentOtps: vi.fn().mockResolvedValue([{ id: 1, body: "test-only-secret" }]),
  recordParentOtpDelivery: vi.fn()
}));
import { authRoutes } from "../src/routes/authRoutes.js";
import { whatsappOutboxRoutes } from "../src/routes/whatsappOutboxRoutes.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { requestParentOtp, verifyParentOtp, pendingParentOtps, recordParentOtpDelivery } from "../src/services/parentOtpService.js";
const app = express();
app.use(express.json());
app.use("/auth", authRoutes);
app.use("/worker", whatsappOutboxRoutes);
app.use(errorHandler);

beforeEach(() => vi.clearAllMocks());
describe("parent OTP HTTP boundaries (mock services)", () => {
  it("keeps the removed email password-reset endpoints unavailable", async () => {
    for (const endpoint of ["forgot-password", "reset-password"]) {
      await request(app).post(`/auth/${endpoint}`).send({ email: "parent@example.test", code: "123456", newPassword: "test-only-password" }).expect(404);
    }
  });
  it("normalizes phone formats and does not expose a code in the request response", async () => {
    const response = await request(app).post("/auth/parent/request-otp").send({ phone: "+62 812-3456-7890" }).expect(200);
    expect(requestParentOtp).toHaveBeenCalledWith("6281234567890");
    expect(response.body.data).toEqual({ message: "generic", retryAfterSeconds: 60, expiresInSeconds: 300 });
    expect(response.headers["cache-control"]).toBe("no-store");
    await request(app).post("/auth/parent/request-otp").send({ phone: "0812-3456-7890" }).expect(200);
    expect(requestParentOtp).toHaveBeenLastCalledWith("6281234567890");
  });
  it("rejects invalid phones and non-six-digit strings before service calls", async () => {
    for (const phone of [null, 6281234567890, "not a phone", "", "12", {}]) {
      await request(app).post("/auth/parent/request-otp").send({ phone }).expect(400);
    }
    expect(requestParentOtp).not.toHaveBeenCalled();
    for (const code of [123456, "12345", "1234567", "123456\n", " 123456", "abc123"]) {
      await request(app).post("/auth/parent/verify-otp").send({ phone: "081234567890", code }).expect(400);
    }
    await request(app).post("/auth/parent/verify-otp").send({ challengeId: "8939b75a-7c3e-4ba4-9094-9a47cdad87bc", code: "123456" }).expect(400);
    expect(verifyParentOtp).not.toHaveBeenCalled();
    const response = await request(app).post("/auth/parent/verify-otp").send({ phone: "081234567890", code: "012345", role: "admin" }).expect(200);
    expect(verifyParentOtp).toHaveBeenCalledWith("6281234567890", "012345");
    expect(response.body.data.user.role).toBe("parent");
    expect(response.headers["cache-control"]).toBe("no-store");
  });
  it("keeps OTP delivery content behind the existing worker token", async () => {
    await request(app).get("/worker/parent-otp/pending").expect(401);
    await request(app).get("/worker/parent-otp/pending").set("Authorization", "Bearer wrong").expect(401);
    expect(pendingParentOtps).not.toHaveBeenCalled();
    const response = await request(app).get("/worker/parent-otp/pending").set("Authorization", `Bearer ${process.env.WHATSAPP_WORKER_TOKEN}`).expect(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.body.data.messages).toHaveLength(1);
    const endpoint = "/worker/parent-otp/1/result";
    await request(app).post(endpoint).set("Authorization", `Bearer ${process.env.WHATSAPP_WORKER_TOKEN}`).send({ generation: "invalid", sent: true }).expect(400);
    await request(app).post(endpoint).set("Authorization", `Bearer ${process.env.WHATSAPP_WORKER_TOKEN}`).send({ generation: "a".repeat(64), sent: "true" }).expect(400);
    await request(app).post("/worker/parent-otp/8939b75a-7c3e-4ba4-9094-9a47cdad87bc/result").set("Authorization", `Bearer ${process.env.WHATSAPP_WORKER_TOKEN}`).send({ generation: "a".repeat(64), sent: true }).expect(400);
    expect(recordParentOtpDelivery).not.toHaveBeenCalled();
    await request(app).post(endpoint).set("Authorization", `Bearer ${process.env.WHATSAPP_WORKER_TOKEN}`).send({ generation: "a".repeat(64), sent: true }).expect(200);
    expect(recordParentOtpDelivery).toHaveBeenCalledWith(1, "a".repeat(64), true);
  });
});
