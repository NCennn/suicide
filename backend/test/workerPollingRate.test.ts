import request from "supertest";
import { expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
  process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters-long";
  process.env.WHATSAPP_WORKER_TOKEN = "test-worker-token-that-is-at-least-32-characters";
});
import { createApp } from "../src/app.js";

it("isolates frequent OTP polling from the notification worker limit while requiring its token", async () => {
  const app = createApp();
  // No worker token: requests reach authentication but never query the database or deliver messages.
  for (let index = 0; index < 301; index++) {
    await request(app).get("/api/v1/whatsapp-outbox/parent-otp/pending").expect(401);
  }
  for (let index = 0; index < 300; index++) {
    await request(app).get("/api/v1/whatsapp-outbox/pending").expect(401);
  }
  await request(app).get("/api/v1/whatsapp-outbox/pending").expect(429);
  const response = await request(app).get("/api/v1/whatsapp-outbox/parent-otp/pending").expect(401);
  expect(response.headers["ratelimit-limit"]).toBe("1200");
}, 15000);
