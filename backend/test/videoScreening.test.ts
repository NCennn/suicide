import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/errors/httpError.js";

const findOne = vi.fn();
const sent: Record<string, unknown>[] = [];
let workerMode: "ok" | "garbage" | "crash" = "ok";
const workerReport = { results: [] };
// Worker palsu: membalas tiap pesan baris-JSON seperti scripts/screening_worker.py.
const spawn = vi.fn((..._args: unknown[]) => {
  const child = Object.assign(new EventEmitter(), {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    stdin: Object.assign(new EventEmitter(), { write: vi.fn() }),
    kill: vi.fn()
  });
  child.stdin.write.mockImplementation((line: string) => {
    const message = JSON.parse(line) as Record<string, unknown>;
    sent.push(message);
    if (workerMode === "crash") {
      child.stdin.emit("error", new Error("write EPIPE"));
      child.emit("exit", 1);
      return;
    }
    if (workerMode === "garbage") child.stdout.write("bukan json\n");
    child.stdout.write(`${JSON.stringify({ id: message.id, ...(message.final ? { report: workerReport } : { ok: true }) })}\n`);
  });
  return child;
});
const env = vi.hoisted(() => ({ screeningDatasetDir: null as string | null, mediaStoragePath: "/media" }));

vi.mock("../src/config/env.js", () => ({ env }));
vi.mock("node:child_process", () => ({ spawn }));
const consentFindOne = vi.fn();
const profileFindOne = vi.fn();
const videoCreate = vi.fn();
vi.mock("../src/models/index.js", () => ({
  Consent: { findOne: consentFindOne },
  ConsultationFlow: { findOne: vi.fn() },
  PatientProfile: { findOne: profileFindOne },
  VideoSession: { findOne, create: videoCreate }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
const requireNoActiveConsultation = vi.fn();
// Tanpa createFlow: skrining video tidak lagi membuat alur (status tes dari DASS-21).
vi.mock("../src/services/consultationFlowService.js", () => ({ listFlowsBySource: vi.fn(), presentConsultation: vi.fn(), requireNoActiveConsultation }));

const { getMyVideoMediaPath, getMyVideoSession, runScreening, startVideoSession, storeVideoChunk } = await import("../src/services/videoService.js");

describe("video screening trial", () => {
  it("is disabled unless SCREENING_DATASET_DIR is set", async () => {
    env.screeningDatasetDir = null;
    await expect(runScreening("patient-a", "1")).rejects.toMatchObject(new HttpError(404, "SCREENING_DISABLED", "Screening is disabled"));
    expect(findOne).not.toHaveBeenCalled();
  });

  it("only screens the patient's own stored video", async () => {
    env.screeningDatasetDir = "/dataset";
    findOne.mockResolvedValue(null);
    await expect(runScreening("patient-a", "2")).rejects.toMatchObject({ status: 404 });
    expect(findOne).toHaveBeenCalledWith({ where: { id: "2", userId: "patient-a" } });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("returns the model output for a stored video", async () => {
    env.screeningDatasetDir = "/dataset";
    const update = vi.fn();
    findOne.mockResolvedValue({ id: 3, storageKey: "u/3.video", update });
    await expect(runScreening("patient-a", "3")).resolves.toEqual({ results: [] });
    expect(spawn.mock.calls[0][1]).toEqual(expect.arrayContaining(["scripts/screening_worker.py", "large-v3-turbo"]));
    expect(sent.at(-1)).toMatchObject({ session: 3, path: "/media/u/3.video", final: true });
    expect(update).toHaveBeenCalledWith({ screeningReport: { results: [] } });
  });

  it("accepts numeric ids from MySQL bigint columns", async () => {
    env.screeningDatasetDir = "/dataset";
    const update = vi.fn();
    findOne.mockResolvedValue({ id: 20, storageKey: "42/20.video", update });
    await expect(runScreening(42 as unknown as string, "20")).resolves.toEqual({ results: [] });
    expect(update).toHaveBeenCalledWith({ screeningReport: { results: [] } });
  });

  it("survives a non-JSON line from the worker", async () => {
    env.screeningDatasetDir = "/dataset";
    workerMode = "garbage";
    findOne.mockResolvedValue({ id: 6, storageKey: "u/6.video", update: vi.fn() });
    await expect(runScreening("patient-a", "6")).resolves.toEqual({ results: [] });
    workerMode = "ok";
  });

  it("fails the request instead of crashing when the worker dies", async () => {
    env.screeningDatasetDir = "/dataset";
    workerMode = "crash";
    const update = vi.fn();
    findOne.mockResolvedValue({ id: 7, storageKey: "u/7.video", update });
    await expect(runScreening("patient-a", "7")).rejects.toMatchObject({ status: 502 });
    expect(update).not.toHaveBeenCalled();
    workerMode = "ok";
    findOne.mockResolvedValue({ id: 8, storageKey: "u/8.video", update });
    await expect(runScreening("patient-a", "8")).resolves.toEqual({ results: [] });
  });
});

describe("integrated test start (video = stage 1)", () => {
  it("requires the current consent, the parent number, and faculty/study program before recording", async () => {
    consentFindOne.mockResolvedValue(null);
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 403, code: "CONSENT_REQUIRED" });
    expect(consentFindOne).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ policyVersion: "kalbu-video-consent-v0.7" }) }));

    consentFindOne.mockResolvedValue({ policyVersion: "kalbu-video-consent-v0.7" });
    profileFindOne.mockResolvedValue({ parentWhatsapp: null, faculty: "Teknik", studyProgram: "Informatika" });
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 409, code: "PARENT_WHATSAPP_REQUIRED" });
    profileFindOne.mockResolvedValue({ parentWhatsapp: "6281200000000", faculty: "Teknik", studyProgram: null });
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 409, code: "STUDY_PROGRAM_REQUIRED" });
    expect(videoCreate).not.toHaveBeenCalled();

    profileFindOne.mockResolvedValue({ parentWhatsapp: "6281200000000", faculty: "Teknik", studyProgram: "Informatika" });
    requireNoActiveConsultation.mockRejectedValueOnce(new HttpError(409, "CONSULTATION_IN_PROGRESS", "open consultation"));
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 409, code: "CONSULTATION_IN_PROGRESS" });
    expect(requireNoActiveConsultation).toHaveBeenCalledWith("patient-a");
    expect(videoCreate).not.toHaveBeenCalled();

    videoCreate.mockResolvedValue({ id: 30 });
    await expect(startVideoSession("patient-a")).resolves.toEqual({ id: 30 });
  });
});

describe("live chunk upload", () => {
  it("is disabled without screening and only accepts the patient's own recording session", async () => {
    env.screeningDatasetDir = null;
    await expect(storeVideoChunk("patient-a", "5", "video/webm", new PassThrough(), 10)).rejects.toMatchObject({ status: 404 });
    env.screeningDatasetDir = "/dataset";
    findOne.mockResolvedValue(null);
    await expect(storeVideoChunk("patient-b", "5", "video/webm", new PassThrough(), 10)).rejects.toMatchObject({ status: 404 });
    expect(findOne).toHaveBeenLastCalledWith({ where: { id: "5", userId: "patient-b", status: "recording" } });
  });
});

describe("video report access", () => {
  it("hides the storage key and reads only the patient's own recorded session", async () => {
    findOne.mockResolvedValue({ id: 4, userId: "patient-a", consentPolicyVersion: "v", storageKey: "u/4.video", transcript: "t" });
    const session = await getMyVideoSession("patient-a", "4");
    expect(session).toMatchObject({ id: 4, transcript: "t", hasMedia: true });
    expect(session).not.toHaveProperty("storageKey");
    expect(session).not.toHaveProperty("userId");
    expect(findOne).toHaveBeenLastCalledWith({ where: { id: "4", userId: "patient-a", status: "recorded" } });
  });

  it("returns 404 for media of another patient's session", async () => {
    findOne.mockResolvedValue(null);
    await expect(getMyVideoMediaPath("patient-b", "4")).rejects.toMatchObject({ status: 404 });
  });
});
