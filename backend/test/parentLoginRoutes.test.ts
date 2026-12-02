import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ request: vi.fn(), verify: vi.fn(), pending: vi.fn(), delivery: vi.fn() }));
vi.mock("../src/services/parentLoginService.js", () => ({ requestParentOtp: mocks.request, verifyParentOtp: mocks.verify, pendingParentOtps: mocks.pending, parentOtpDelivery: mocks.delivery }));
vi.mock("../src/controllers/authController.js", () => Object.fromEntries(["googleLogin", "loginUser", "logout", "me", "register"].map((name) => [name, vi.fn()])));
vi.mock("../src/controllers/whatsappOutboxController.js", () => Object.fromEntries(["deliveryResultController", "pendingMessagesController", "reportDataController", "reportPdfController"].map((name) => [name, vi.fn()])));
vi.mock("../src/middleware/authenticate.js", () => ({ authenticate: vi.fn() }));
vi.mock("../src/config/env.js", () => ({ env: { whatsappWorkerToken: "worker-only-test-token", nodeEnv: "test" } }));
import { authRoutes } from "../src/routes/authRoutes.js";
import { whatsappOutboxRoutes } from "../src/routes/whatsappOutboxRoutes.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
const app = express();
app.use(express.json());
app.use("/auth", authRoutes);
app.use("/whatsapp-outbox", whatsappOutboxRoutes);
app.use(errorHandler);
const challengeId = "8939b75a-7c3e-4ba4-9094-9a47cdad87bc";
beforeEach(() => vi.clearAllMocks());
describe("parent login HTTP boundaries", () => {
  it("normalizes phone and prevents caching auth responses", async () => {
    mocks.request.mockResolvedValue({ challengeId, message: "Kode diminta" });
    await request(app).post("/auth/parent/request-otp").send({ phone: "081234567890" }).expect("Cache-Control", "no-store").expect(200);
    expect(mocks.request).toHaveBeenCalledWith("6281234567890");
    await request(app).post("/auth/parent/verify-otp").send({ challengeId, code: "abc" }).expect(400);
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it("keeps plaintext delivery codes behind the worker token", async () => {
    mocks.pending.mockResolvedValue([]);
    for (const token of ["", "Bearer parent-session-token"]) {
      await request(app).get("/whatsapp-outbox/parent-otp/pending").set("Authorization", token).expect(401);
    }
    expect(mocks.pending).not.toHaveBeenCalled();
    await request(app).get("/whatsapp-outbox/parent-otp/pending").set("Authorization", "Bearer worker-only-test-token").expect("Cache-Control", "no-store").expect(200);
    expect(mocks.pending).toHaveBeenCalledOnce();
  });
  it("validates worker acknowledgements", async () => {
    await request(app).post(`/whatsapp-outbox/parent-otp/${challengeId}/result`).set("Authorization", "Bearer worker-only-test-token").send({ sent: "true" }).expect(400);
    expect(mocks.delivery).not.toHaveBeenCalled();
  });
});
