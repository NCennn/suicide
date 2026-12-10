import { EventEmitter } from "node:events";
import path from "node:path";
import { PassThrough } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/errors/httpError.js";
import { writeAudit } from "../src/services/auditService.js";

const findOne = vi.fn();
const sent: Record<string, unknown>[] = [];
let workerMode: "ok" | "garbage" | "crash" = "ok";
const workerReport = {
  modelId: "a".repeat(64),
  results: [{ model: "multimodal-riset (rata_visual_teks)", prediction: "krisis",
    probabilities: { tidak_krisis: 0.1, krisis: 0.8, percobaan_bunuh_diri: 0.1 } }]
};
const workerFeatures = { modelId: workerReport.modelId, inputs: { teks: [1], visual_mean: [2], teks_available: true, visual_mean_available: true } };
// Worker palsu: membalas tiap pesan baris-JSON seperti screening/screening_worker.py.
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
    child.stdout.write(`${JSON.stringify({ id: message.id, ...(message.final ? { report: workerReport } : message.prepare ? { features: workerFeatures } : { ok: true }) })}\n`);
  });
  return child;
});
const env = vi.hoisted(() => ({ screeningDir: null as string | null, screeningModelDir: "/model", mediaStoragePath: "/media", screeningSimulation: false }));

vi.mock("../src/config/env.js", () => ({ env }));
vi.mock("node:child_process", () => ({ spawn }));
const consentFindOne = vi.fn();
const profileFindOne = vi.fn();
const videoCreate = vi.fn();
const videoUpdate = vi.fn();
const statusChangeFindAll = vi.fn().mockResolvedValue([]);
vi.mock("../src/models/index.js", () => ({
  Consent: { findOne: consentFindOne },
  DepressionStatusChange: { findAll: statusChangeFindAll },
  PatientProfile: { findOne: profileFindOne },
  User: {},
  VideoSession: { findOne, create: videoCreate, update: videoUpdate },
  depressionStatuses: ["tidak_krisis", "krisis", "percobaan_bunuh_diri"],
  sequelize: { transaction: (callback: (transaction: string) => unknown) => callback("tx") }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
const enqueueScreeningWhatsapp = vi.fn();
vi.mock("../src/services/screeningWhatsappService.js", () => ({ enqueueScreeningWhatsapp }));

const { getMyVideoMediaPath, getMyVideoSession, prepareScreening, runScreening, startVideoSession, storeVideoChunk, submitVideoPhq9 } = await import("../src/services/videoService.js");

const recorded = (id: number, extra: Record<string, unknown> = {}) => ({ id, storageKey: `u/${id}.video`, screeningReport: null, depressionStatus: null, update: vi.fn(), ...extra });

describe("video screening = test result", () => {
  it("is disabled unless SCREENING_DIR is set", async () => {
    env.screeningDir = null;
    await expect(runScreening("patient-a", "1")).rejects.toMatchObject(new HttpError(404, "SCREENING_DISABLED", "Screening is disabled"));
    expect(findOne).not.toHaveBeenCalled();
  });

  it("only screens the patient's own recorded video", async () => {
    env.screeningDir = "/screening";
    findOne.mockResolvedValue(null);
    await expect(runScreening("patient-a", "2")).rejects.toMatchObject({ status: 404 });
    expect(findOne).toHaveBeenCalledWith({ where: { id: "2", userId: "patient-a", status: "recorded" } });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("saves the report and depression status with WhatsApp notifications in one transaction", async () => {
    env.screeningDir = "/screening";
    const session = recorded(3);
    findOne.mockResolvedValue(session);
    await expect(runScreening("5", "3")).resolves.toEqual(workerReport);
    expect(spawn.mock.calls[0][0]).toBe(path.join(path.resolve(process.cwd(), "/screening"), ".venv/bin/python"));
    expect(spawn.mock.calls[0][1]).toEqual(["screening_worker.py", "--model-dir", path.resolve(process.cwd(), "/model")]);
    expect(sent.at(-1)).toMatchObject({ session: 3, path: path.resolve(process.cwd(), "/media/u/3.video"), final: true });
    expect(session.update).toHaveBeenCalledWith({ screeningReport: workerReport, depressionStatus: "krisis" }, { transaction: "tx" });
    expect(enqueueScreeningWhatsapp).toHaveBeenCalledWith(session, "krisis", "tx", true);
  });

  it("accepts numeric ids from MySQL columns", async () => {
    env.screeningDir = "/screening";
    const session = recorded(20);
    findOne.mockResolvedValue(session);
    await expect(runScreening(42 as unknown as string, "20")).resolves.toEqual(workerReport);
    expect(enqueueScreeningWhatsapp).toHaveBeenLastCalledWith(session, "krisis", "tx", true);
  });

  it("allows finishing another test without consultation flow limits", async () => {
    env.screeningDir = "/screening";
    enqueueScreeningWhatsapp.mockClear();
    const session = recorded(9);
    findOne.mockResolvedValue(session);
    await expect(runScreening("7", "9")).resolves.toEqual(workerReport);
    expect(enqueueScreeningWhatsapp).toHaveBeenCalledWith(session, "krisis", "tx", true);
  });

  it("returns the saved result on retry without running the model again", async () => {
    env.screeningDir = "/screening";
    const session = recorded(10, { screeningReport: workerReport, depressionStatus: "krisis" });
    findOne.mockResolvedValue(session);
    const calls = sent.length;
    await expect(runScreening("patient-a", "10")).resolves.toEqual(workerReport);
    expect(sent.length).toBe(calls);
    expect(session.update).not.toHaveBeenCalled();
  });

  it("fails with 502 and saves nothing for an unknown model class", async () => {
    env.screeningDir = "/screening";
    enqueueScreeningWhatsapp.mockClear();
    const original = workerReport.results[0].prediction;
    workerReport.results[0].prediction = "sedang_berat";
    const session = recorded(11);
    findOne.mockResolvedValue(session);
    await expect(runScreening("patient-a", "11")).rejects.toMatchObject({ status: 502 });
    expect(session.update).not.toHaveBeenCalled();
    expect(enqueueScreeningWhatsapp).not.toHaveBeenCalled();
    workerReport.results[0].prediction = original;
  });

  it("survives a non-JSON line from the worker", async () => {
    env.screeningDir = "/screening";
    workerMode = "garbage";
    findOne.mockResolvedValue(recorded(6));
    await expect(runScreening("patient-a", "6")).resolves.toEqual(workerReport);
    workerMode = "ok";
  });

  it("fails the request instead of crashing when the worker dies", async () => {
    env.screeningDir = "/screening";
    workerMode = "crash";
    const session = recorded(7);
    findOne.mockResolvedValue(session);
    await expect(runScreening("patient-a", "7")).rejects.toMatchObject({ status: 502 });
    expect(session.update).not.toHaveBeenCalled();
    workerMode = "ok";
    findOne.mockResolvedValue(recorded(8));
    await expect(runScreening("patient-a", "8")).resolves.toEqual(workerReport);
  });
});

describe("browser screening verification", () => {
  it("does not disclose features of another patient's session", async () => {
    env.screeningDir = "/screening";
    findOne.mockResolvedValue(null);
    const calls = sent.length;
    await expect(prepareScreening("patient-b", "30")).rejects.toMatchObject({ status: 404 });
    expect(findOne).toHaveBeenLastCalledWith({ where: { id: "30", userId: "patient-b", status: "recorded" } });
    expect(sent).toHaveLength(calls);
  });

  it("prepares features without saving a report", async () => {
    enqueueScreeningWhatsapp.mockClear();
    const session = recorded(31);
    findOne.mockResolvedValue(session);
    await expect(prepareScreening("5", "31")).resolves.toEqual({ features: workerFeatures });
    expect(sent.at(-1)).toMatchObject({ session: 31, prepare: true });
    expect(session.update).not.toHaveBeenCalled();
    expect(enqueueScreeningWhatsapp).not.toHaveBeenCalled();
  });

  it("uses the saved result on a prepare retry", async () => {
    findOne.mockResolvedValue(recorded(32, { screeningReport: workerReport, depressionStatus: "krisis" }));
    const calls = sent.length;
    await expect(prepareScreening("5", "32")).resolves.toEqual({ screening: workerReport });
    expect(sent).toHaveLength(calls);
  });

  it("saves the server result after checking float32 browser probabilities", async () => {
    const session = recorded(33);
    findOne.mockResolvedValue(session);
    await expect(runScreening("5", "33", { modelId: workerReport.modelId, probabilities: [0.10000001, 0.8, 0.09999999] })).resolves.toEqual(workerReport);
    expect(session.update).toHaveBeenCalledWith({ screeningReport: workerReport, depressionStatus: "krisis" }, { transaction: "tx" });
  });

  it("rejects altered probabilities or a stale model before saving", async () => {
    for (const result of [
      { modelId: workerReport.modelId, probabilities: [0.9, 0.05, 0.05] },
      { modelId: "b".repeat(64), probabilities: [0.1, 0.8, 0.1] }
    ]) {
      enqueueScreeningWhatsapp.mockClear();
      const session = recorded(34);
      findOne.mockResolvedValue(session);
      await expect(runScreening("5", "34", result)).rejects.toMatchObject({ status: 409, code: "SCREENING_RESULT_MISMATCH" });
      expect(session.update).not.toHaveBeenCalled();
      expect(enqueueScreeningWhatsapp).not.toHaveBeenCalled();
    }
  });
});

describe("PHQ-9 after recording", () => {
  const input = { version: "phq9-id-v1", answers: [0, 1, 2, 3, 0, 1, 2, 3, 1] };
  const saved = { ...input, totalScore: 13, submittedAt: "2026-11-16T12:00:00.000Z" };
  const currentSession = (extra: Record<string, unknown> = {}) => recorded(40, { consentPolicyVersion: "kalbu-video-consent-v0.9", phq9: null, ...extra });

  beforeEach(() => {
    env.screeningDir = "/screening";
    videoUpdate.mockReset().mockResolvedValue([1]);
    vi.mocked(writeAudit).mockClear();
    enqueueScreeningWhatsapp.mockClear();
  });

  it("only accepts the patient's own recorded video with media and current consent", async () => {
    findOne.mockResolvedValue(null);
    await expect(submitVideoPhq9("other-patient", "40", input)).rejects.toMatchObject({ status: 404 });
    expect(findOne).toHaveBeenLastCalledWith({ where: { id: "40", userId: "other-patient", status: "recorded" } });
    findOne.mockResolvedValue(currentSession({ storageKey: null }));
    await expect(submitVideoPhq9("5", "40", input)).rejects.toMatchObject({ code: "VIDEO_REQUIRED" });
    findOne.mockResolvedValue(currentSession({ consentPolicyVersion: "kalbu-video-consent-v0.8" }));
    await expect(submitVideoPhq9("5", "40", input)).rejects.toMatchObject({ code: "PHQ9_CONSENT_REQUIRED" });
    expect(videoUpdate).not.toHaveBeenCalled();
  });

  it("calculates and stores the score on the server without opening a consultation or logging answers", async () => {
    findOne.mockResolvedValue(currentSession());
    const result = await submitVideoPhq9("5", "40", input);
    expect(result).toMatchObject({ ...input, totalScore: 13, submittedAt: expect.any(String) });
    expect(videoUpdate).toHaveBeenCalledWith({ phq9: result }, expect.objectContaining({ where: expect.objectContaining({ id: 40, userId: "5", status: "recorded" }) }));
    expect(writeAudit).toHaveBeenCalledWith({ actorUserId: "5", action: "video.phq9.submitted", targetType: "video_session", targetId: 40 });
    expect(enqueueScreeningWhatsapp).not.toHaveBeenCalled();
  });

  it("preserves the first submission and safely handles retries and concurrent identical submissions", async () => {
    findOne.mockResolvedValue(currentSession({ phq9: saved }));
    await expect(submitVideoPhq9("5", "40", input)).resolves.toEqual(saved);
    expect(videoUpdate).not.toHaveBeenCalled();
    expect(writeAudit).not.toHaveBeenCalled();
    await expect(submitVideoPhq9("5", "40", { ...input, answers: Array(9).fill(0) })).rejects.toMatchObject({ code: "PHQ9_ALREADY_SUBMITTED" });
    expect(videoUpdate).not.toHaveBeenCalled();

    findOne.mockResolvedValueOnce(currentSession()).mockResolvedValueOnce(currentSession({ phq9: saved }));
    videoUpdate.mockResolvedValueOnce([0]);
    await expect(submitVideoPhq9("5", "40", input)).resolves.toEqual(saved);
    expect(writeAudit).not.toHaveBeenCalled();
  });

  it("refuses a concurrent different submission and never overwrites a completed report", async () => {
    findOne.mockResolvedValueOnce(currentSession()).mockResolvedValueOnce(currentSession({ phq9: { ...saved, answers: Array(9).fill(0) } }));
    videoUpdate.mockResolvedValueOnce([0]);
    await expect(submitVideoPhq9("5", "40", input)).rejects.toMatchObject({ code: "PHQ9_ALREADY_SUBMITTED" });
    videoUpdate.mockClear();
    findOne.mockResolvedValue(currentSession({ screeningReport: workerReport }));
    await expect(submitVideoPhq9("5", "40", input)).rejects.toMatchObject({ code: "PHQ9_ALREADY_SUBMITTED" });
    expect(videoUpdate).not.toHaveBeenCalled();
  });

  it("blocks both browser preparation and server-only analysis until PHQ-9 is saved for new sessions", async () => {
    findOne.mockResolvedValue(currentSession());
    const calls = sent.length;
    await expect(prepareScreening("5", "40")).rejects.toMatchObject({ code: "PHQ9_REQUIRED" });
    await expect(runScreening("5", "40")).rejects.toMatchObject({ code: "PHQ9_REQUIRED" });
    expect(sent).toHaveLength(calls);
    expect(enqueueScreeningWhatsapp).not.toHaveBeenCalled();
  });

  it("keeps the model classification separate from PHQ-9 and exposes saved answers through the owned report", async () => {
    const phq9 = { ...saved, answers: Array(9).fill(0), totalScore: 0 };
    const session = currentSession({ phq9 });
    findOne.mockResolvedValue(session);
    await expect(runScreening("5", "40")).resolves.toEqual(workerReport);
    expect(enqueueScreeningWhatsapp).toHaveBeenCalledWith(session, "krisis", "tx", true);
    await expect(getMyVideoSession("5", "40")).resolves.toMatchObject({ phq9 });
  });
});

describe("integrated test start (video = stage 1)", () => {
  it("requires the current consent and the parent number before recording", async () => {
    consentFindOne.mockResolvedValue(null);
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 403, code: "CONSENT_REQUIRED" });
    expect(consentFindOne).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ policyVersion: "kalbu-video-consent-v0.9" }) }));

    consentFindOne.mockResolvedValue({ policyVersion: "kalbu-video-consent-v0.9" });
    profileFindOne.mockResolvedValue({ parentWhatsapp: null });
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 409, code: "PARENT_WHATSAPP_REQUIRED" });
    expect(videoCreate).not.toHaveBeenCalled();

    profileFindOne.mockResolvedValue({ parentWhatsapp: "6281200000000" });
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 409, code: "PROFILE_INCOMPLETE" });
    profileFindOne.mockResolvedValue({ parentWhatsapp: "6281200000000", age: 21, activity: "   " });
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 409, code: "PROFILE_INCOMPLETE" });
    expect(videoCreate).not.toHaveBeenCalled();
    profileFindOne.mockResolvedValue({ parentWhatsapp: "6281200000000", age: 21, activity: "Kuliah" });
    videoCreate.mockResolvedValue({ id: 30 });
    await expect(startVideoSession("patient-a")).resolves.toEqual({ id: 30 });
  });
});

describe("live chunk upload", () => {
  it("is disabled without screening and only accepts the patient's own recording session", async () => {
    env.screeningDir = null;
    await expect(storeVideoChunk("patient-a", "5", "video/webm", new PassThrough(), 10)).rejects.toMatchObject({ status: 404 });
    env.screeningDir = "/screening";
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


describe("simulation isolation", () => {
  it("does not rewrite an old model report when simulation is enabled", async () => {
    env.screeningDir = "/screening";
    env.screeningSimulation = true;
    const session = recorded(69, { screeningReport: workerReport });
    findOne.mockResolvedValue(session);
    const count = sent.length;
    try {
      await expect(runScreening("5", "69")).resolves.toEqual(workerReport);
      expect(session.update).not.toHaveBeenCalled();
      expect(sent).toHaveLength(count);
    } finally { env.screeningSimulation = false; }
  });

  it("stores an explicitly simulated class without queuing WhatsApp or altering model probabilities", async () => {
    env.screeningDir = "/screening";
    env.screeningSimulation = true;
    enqueueScreeningWhatsapp.mockClear();
    const session = recorded(70, { phq9: { version: "phq9-id-v1", answers: [3, 3, 3, 3, 2, 0, 0, 0, 0], totalScore: 14, submittedAt: "2026-12-04T00:00:00Z" } });
    findOne.mockResolvedValue(session);
    try {
      const result = await runScreening("5", "70") as { simulation: { prediction: string }; originalModelReport: object };
      expect(result.simulation.prediction).toBe("tidak_krisis");
      expect(result.originalModelReport).toEqual(workerReport);
      expect(enqueueScreeningWhatsapp).not.toHaveBeenCalled();
      expect(session.update).toHaveBeenCalledWith({ screeningReport: result }, { transaction: "tx" });
      findOne.mockResolvedValue({ ...session, screeningReport: result });
      const count = sent.length;
      await expect(runScreening("5", "70")).resolves.toEqual(result);
      await expect(prepareScreening("5", "70")).resolves.toEqual({ screening: result });
      expect(sent).toHaveLength(count);
    } finally { env.screeningSimulation = false; }
  });
});
