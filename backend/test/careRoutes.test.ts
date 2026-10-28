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
    "patientReportController",
    "patientVideoReportController",
    "patientVideoMediaController",
    "createFollowUpController",
    "updateFollowUpController",
    "recommendPsychologistController",
    "recommendExternalPsychologistController",
    "recommendPsychiatristController",
    "completeConsultationController",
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

const reads = ["/patients", "/patients/2", "/patients/2/reports/7", "/patients/2/videos/5", "/videos/5/media"];
const writes = [
  ["post", "/reports/7/follow-ups"],
  ["put", "/follow-ups/9"],
  ["post", "/consultations/3/recommend-psychologist"],
  ["post", "/consultations/3/recommend-external-psychologist"],
  ["post", "/consultations/3/recommend-psychiatrist"],
  ["post", "/consultations/3/complete"],
  ["patch", "/consultations/3/depression-status"]
] as const;

// Keputusan 2026-10-28: admin membaca semua data pasien, tanpa aksi tulis.
describe("care routes", () => {
  it("lets an admin read every patient endpoint", async () => {
    for (const path of reads) await request(app).get(path).set("x-role", "admin").expect(200);
  });

  it("keeps follow-ups, referrals, and status changes professional-only", async () => {
    for (const [method, path] of writes) {
      await request(app)[method](path).set("x-role", "admin").expect(403);
      await request(app)[method](path).set("x-role", "psychologist").expect(200);
    }
  });

  it("still refuses patients", async () => {
    await request(app).get("/patients").set("x-role", "patient").expect(403);
  });
});
