import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/errors/httpError.js";

const findOne = vi.fn();
const sent: Record<string, unknown>[] = [];
let workerMode: "ok" | "garbage" | "crash" = "ok";
const workerReport = { results: [{ model: "multimodal-svm", prediction: "krisis", probabilities: { krisis: 0.8 } }] };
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
    child.stdout.write(`${JSON.stringify({ id: message.id, ...(message.final ? { report: workerReport } : { ok: true }) })}\n`);
  });
  return child;
});
const env = vi.hoisted(() => ({ screeningDir: null as string | null, screeningModelDir: "/model", mediaStoragePath: "/media" }));

vi.mock("../src/config/env.js", () => ({ env }));
vi.mock("node:child_process", () => ({ spawn }));
const consentFindOne = vi.fn();
const profileFindOne = vi.fn();
const videoCreate = vi.fn();
const flowCount = vi.fn().mockResolvedValue(0);
vi.mock("../src/models/index.js", () => ({
  Consent: { findOne: consentFindOne },
  ConsultationFlow: { findOne: vi.fn(), count: flowCount },
  PatientProfile: { findOne: profileFindOne },
  VideoSession: { findOne, create: videoCreate },
  depressionStatuses: ["tidak_krisis", "krisis", "percobaan_bunuh_diri"],
  sequelize: { transaction: (callback: (transaction: string) => unknown) => callback("tx") }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
const requireNoActiveConsultation = vi.fn();
const createFlow = vi.fn();
vi.mock("../src/services/consultationFlowService.js", () => ({ createFlow, listFlowsBySource: vi.fn(), presentConsultation: vi.fn(), requireNoActiveConsultation }));

const { getMyVideoMediaPath, getMyVideoSession, runScreening, startVideoSession, storeVideoChunk } = await import("../src/services/videoService.js");

const recorded = (id: number, extra: Record<string, unknown> = {}) => ({ id, storageKey: `u/${id}.video`, screeningReport: null, update: vi.fn(), ...extra });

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

  it("saves the report and opens one consultation flow with the model class, in one transaction", async () => {
    env.screeningDir = "/screening";
    const session = recorded(3);
    findOne.mockResolvedValue(session);
    await expect(runScreening("5", "3")).resolves.toEqual(workerReport);
    expect(spawn.mock.calls[0][0]).toBe("/screening/.venv/bin/python");
    expect(spawn.mock.calls[0][1]).toEqual(["screening_worker.py", "--svm", "/model/haf/multimodal_svm_model.pkl", "--onnx", "/model/onnx/resnet50_visual_extractor.onnx"]);
    expect(sent.at(-1)).toMatchObject({ session: 3, path: "/media/u/3.video", final: true });
    expect(session.update).toHaveBeenCalledWith({ screeningReport: workerReport }, { transaction: "tx" });
    expect(requireNoActiveConsultation).toHaveBeenCalledWith("5", "tx");
    expect(createFlow).toHaveBeenCalledWith(3, 5, "krisis", "tx");
  });

  it("accepts numeric ids from MySQL columns", async () => {
    env.screeningDir = "/screening";
    findOne.mockResolvedValue(recorded(20));
    await expect(runScreening(42 as unknown as string, "20")).resolves.toEqual(workerReport);
    expect(createFlow).toHaveBeenLastCalledWith(20, 42, "krisis", "tx");
  });

  it("rejects a test finished while another consultation is open, without a flow", async () => {
    env.screeningDir = "/screening";
    createFlow.mockClear();
    findOne.mockResolvedValue(recorded(9));
    requireNoActiveConsultation.mockRejectedValueOnce(new HttpError(409, "CONSULTATION_IN_PROGRESS", "open consultation"));
    await expect(runScreening("patient-a", "9")).rejects.toMatchObject({ status: 409, code: "CONSULTATION_IN_PROGRESS" });
    expect(createFlow).not.toHaveBeenCalled();
  });

  it("returns the saved result on retry without running the model again", async () => {
    env.screeningDir = "/screening";
    const session = recorded(10, { screeningReport: workerReport });
    findOne.mockResolvedValue(session);
    flowCount.mockResolvedValueOnce(1);
    const calls = sent.length;
    await expect(runScreening("patient-a", "10")).resolves.toEqual(workerReport);
    expect(sent.length).toBe(calls);
    expect(session.update).not.toHaveBeenCalled();
  });

  it("fails with 502 and saves nothing for an unknown model class", async () => {
    env.screeningDir = "/screening";
    createFlow.mockClear();
    const original = workerReport.results[0].prediction;
    workerReport.results[0].prediction = "sedang_berat";
    const session = recorded(11);
    findOne.mockResolvedValue(session);
    await expect(runScreening("patient-a", "11")).rejects.toMatchObject({ status: 502 });
    expect(session.update).not.toHaveBeenCalled();
    expect(createFlow).not.toHaveBeenCalled();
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

describe("integrated test start (video = stage 1)", () => {
  it("requires the current consent, the parent number, and faculty/study program before recording", async () => {
    consentFindOne.mockResolvedValue(null);
    await expect(startVideoSession("patient-a")).rejects.toMatchObject({ status: 403, code: "CONSENT_REQUIRED" });
    expect(consentFindOne).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ policyVersion: "kalbu-video-consent-v0.8" }) }));

    consentFindOne.mockResolvedValue({ policyVersion: "kalbu-video-consent-v0.8" });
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
