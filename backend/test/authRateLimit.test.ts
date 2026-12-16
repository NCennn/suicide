import request from "supertest";
import { expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
  process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters-long";
});
import { createApp } from "../src/app.js";

it("returns JSON 429 on auth rate limit, isolates client IPs behind private proxies, and counts parent OTP once", async () => {
  const app = createApp();
  const proxyChainA = "203.0.113.10, 172.18.0.2";
  const proxyChainB = "203.0.113.11, 172.18.0.2";
  const proxyChainC = "203.0.113.12, 172.18.0.2";

  // Payload kosong gagal di validasi (400) sebelum menyentuh database.
  for (let index = 0; index < 20; index++) {
    await request(app)
      .post("/api/v1/auth/login")
      .set("X-Forwarded-For", proxyChainA)
      .send({})
      .expect(400);
  }

  const limited = await request(app)
    .post("/api/v1/auth/login")
    .set("X-Forwarded-For", proxyChainA)
    .send({})
    .expect(429);
  expect(limited.body).toEqual({
    error: {
      code: "RATE_LIMITED",
      message: "Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi."
    }
  });

  // Pengguna lain di belakang dua hop proxy privat yang sama tidak ikut terkena batas IP pertama.
  await request(app)
    .post("/api/v1/auth/login")
    .set("X-Forwarded-For", proxyChainB)
    .send({})
    .expect(400);

  // /api/v1/auth/parent hanya terpasang sekali sehingga sisa kuota berkurang 1 tiap permintaan.
  const firstOtp = await request(app)
    .post("/api/v1/auth/parent/request-otp")
    .set("X-Forwarded-For", proxyChainC)
    .send({})
    .expect(400);
  expect(firstOtp.headers["ratelimit-remaining"]).toBe("19");

  const secondOtp = await request(app)
    .post("/api/v1/auth/parent/request-otp")
    .set("X-Forwarded-For", proxyChainC)
    .send({})
    .expect(400);
  expect(secondOtp.headers["ratelimit-remaining"]).toBe("18");
});
