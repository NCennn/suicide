import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";

const secret = "test-secret-that-is-at-least-32-characters-long";
vi.mock("../src/config/env.js", () => ({ env: { jwtSecret: secret } }));
const findByPk = vi.fn();
vi.mock("../src/models/index.js", () => ({ User: { findByPk } }));

const { authenticate } = await import("../src/middleware/authenticate.js");

function run(baseUrl: string, path: string) {
  const token = jwt.sign({ role: "lecturer" }, secret, { subject: "7" });
  const req = { baseUrl, path, header: () => `Bearer ${token}` } as unknown as Request;
  const next = vi.fn();
  return authenticate(req, {} as Response, next as NextFunction).then(() => next.mock.calls[0][0]);
}

describe("authenticate: password awal wajib diganti", () => {
  beforeEach(() => findByPk.mockResolvedValue({ id: "7", role: "lecturer", status: "active", mustChangePassword: true }));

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
    findByPk.mockResolvedValue({ id: "7", role: "lecturer", status: "active", mustChangePassword: false });
    expect(await run("/api/v1/care", "/patients")).toBeUndefined();
  });
});
