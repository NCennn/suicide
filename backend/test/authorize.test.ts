import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { authorize } from "../src/middleware/authorize.js";
import { HttpError } from "../src/errors/httpError.js";

describe("authorize", () => {
  it("allows matching roles", () => {
    const next = vi.fn();
    authorize(["admin"])({ user: { id: "u1", role: "admin" } } as Request, {} as Response, next as NextFunction);
    expect(next).toHaveBeenCalledWith();
  });

  it("denies missing or mismatched roles", () => {
    const next = vi.fn();
    authorize(["admin"])({ user: { id: "u1", role: "adolescent" } } as Request, {} as Response, next as NextFunction);
    expect(next.mock.calls[0][0]).toBeInstanceOf(HttpError);
    expect(next.mock.calls[0][0].status).toBe(403);
  });
});
