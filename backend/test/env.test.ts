import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
  process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters-long";
});

import { parsePort } from "../src/config/env.js";

describe("environment parsing", () => {
  it("uses the default port and accepts valid ports", () => {
    expect(parsePort(undefined)).toBe(4000);
    expect(parsePort("8080")).toBe(8080);
  });

  it("rejects invalid ports", () => {
    expect(() => parsePort("0")).toThrow();
    expect(() => parsePort("not-a-port")).toThrow();
  });

  it("refuses simulation in production", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SCREENING_SIMULATION", "true");
    try {
      await expect(import("../src/config/env.js")).rejects.toThrow("only allowed in development/test");
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
