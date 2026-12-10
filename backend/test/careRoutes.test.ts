import express, { type NextFunction, type Request, type Response } from "express";
import request from "supertest";
import { describe, it, vi } from "vitest";
import type { Role } from "../src/models/index.js";

// Hanya otorisasi route yang diuji: controller diganti penanda, peran diambil dari header (mock khusus test, bukan token).
vi.mock("../src/controllers/careController.js", () => {
  const reached = (_req: Request, res: Response) => res.json({ reached: true });
  const names = [
    "listMyPatientsController",
    "patientRecordController",
    "patientVideoReportController",
    "patientVideoMediaController",
    "createFollowUpController",
    "updateFollowUpController",
    "updateDepressionStatusController"
  ];
  return Object.fromEntries(names.map((name) => [name, reached]));
});
vi.mock("../src/middleware/authenticate.js", () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.user = { id: "1", role: req.header("x-role") as Role };
    next();
  }
}));

const { careRoutes } = await import("../src/routes/careRoutes.js");
const { errorHandler } = await import("../src/middleware/errorHandler.js");
const app = express();
app.use(careRoutes);
app.use(errorHandler);

const reads = ["/patients", "/patients/2", "/patients/2/videos/5", "/videos/5/media"];
const writes = [
  ["post", "/videos/5/follow-ups"],
  ["put", "/follow-ups/9"],
  ["patch", "/videos/5/depression-status"]
] as const;

// Keputusan 2026-10-28: admin tidak mengakses endpoint klinis langsung.
describe("care routes", () => {
  it("refuses admin on every clinical patient endpoint (403)", async () => {
    for (const path of reads) await request(app).get(path).set("x-role", "admin").expect(403);
  });

  it("keeps follow-ups and status changes professional-only", async () => {
    for (const [method, path] of writes) {
      await request(app)[method](path).set("x-role", "admin").expect(403);
      await request(app)[method](path).set("x-role", "psychologist").expect(200);
    }
  });

  it("still refuses patients and lecturer", async () => {
    await request(app).get("/patients").set("x-role", "patient").expect(403);
    await request(app).get("/patients").set("x-role", "lecturer").expect(403);
  });
});
