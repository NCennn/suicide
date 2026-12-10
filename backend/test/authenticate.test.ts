import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { createHmac } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const secret = "test-secret-that-is-at-least-32-characters-long";
vi.mock("../src/config/env.js", () => ({ env: { jwtSecret: secret } }));
const findByPk = vi.fn();
vi.mock("../src/models/index.js", () => ({ User: { findByPk } }));

const { authenticate } = await import("../src/middleware/authenticate.js");

function run(baseUrl: string, path: string) {
  const token = jwt.sign({ role: "psychiatric_nurse" }, secret, { subject: "7" });
  const req = { baseUrl, path, header: () => `Bearer ${token}` } as unknown as Request;
  const next = vi.fn();
  return authenticate(req, {} as Response, next as NextFunction).then(() => next.mock.calls[0][0]);
}

describe("authenticate: password awal wajib diganti", () => {
  beforeEach(() => findByPk.mockResolvedValue({ id: "7", role: "psychiatric_nurse", status: "active", mustChangePassword: true }));

  it("menolak rute lain dengan PASSWORD_CHANGE_REQUIRED", async () => {
    const error = await run("/api/v1/care", "/patients");
    expect(error.status).toBe(403);
    expect(error.code).toBe("PASSWORD_CHANGE_REQUIRED");
  });

  it("tetap membuka cek sesi, logout, dan ganti password", async () => {
    for (const [base, path] of [["/api/v1/auth", "/me"], ["/api/v1/auth", "/logout"], ["/api/v1/profile", "/password"]]) {
      expect(await run(base, path)).toBeUndefined();
    }
  });

  it("membuka semua rute setelah password diganti", async () => {
    findByPk.mockResolvedValue({ id: "7", role: "psychiatric_nurse", status: "active", mustChangePassword: false });
    expect(await run("/api/v1/care", "/patients")).toBeUndefined();
  });
});

describe("authenticate: parent phone identity", () => {
  it("accepts a verified phone session and rejects it after the login number changes", async () => {
    const whatsapp = "6281234567890";
    const parentPhone = createHmac("sha256", secret).update(`parent-session:v1:${whatsapp}`).digest("hex");
    const token = jwt.sign({ role: "parent", parentPhone }, secret, { subject: "7" });
    const req = { baseUrl: "/api/v1/auth", path: "/me", header: () => `Bearer ${token}` } as unknown as Request;
    const next = vi.fn();
    findByPk.mockResolvedValue({ id: "7", role: "parent", status: "active", mustChangePassword: false, whatsapp });
    await authenticate(req, {} as Response, next);
    expect(next).toHaveBeenLastCalledWith();
    findByPk.mockResolvedValue({ id: "7", role: "parent", status: "active", mustChangePassword: false, whatsapp: "6289876543210" });
    await authenticate(req, {} as Response, next);
    expect(next.mock.calls[1][0]).toMatchObject({ status: 401 });
    expect(await run("/api/v1/auth", "/me")).toMatchObject({ status: 401 });
  });
});
