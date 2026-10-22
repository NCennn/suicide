import { beforeEach, describe, expect, it, vi } from "vitest";

const flowFindByPk = vi.fn();
const flowUpdate = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindOne = vi.fn();
const outboxCreate = vi.fn();
const outboxFindByPk = vi.fn();
const profileFindOne = vi.fn();
const autoAssignByRole = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { count: assignmentCount, findOne: assignmentFindOne },
  ConsultationFlow: { findByPk: flowFindByPk, update: flowUpdate },
  Notification: { create: vi.fn() },
  PatientProfile: { findOne: profileFindOne },
  User: {},
  WhatsappOutbox: { create: outboxCreate, findByPk: outboxFindByPk },
  sequelize: { transaction: (callback: (transaction: object) => unknown) => callback({}) }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
vi.mock("../src/services/collaborationService.js", () => ({ autoAssignByRole }));

const { completeConsultation, parentMessage, recommendExternalPsychologist, recommendPsychiatrist, recommendPsychologist, stepStates } = await import(
  "../src/services/consultationFlowService.js"
);
const { recordDeliveryResult } = await import("../src/services/whatsappOutboxService.js");

const lecturer = { id: "20", role: "lecturer" };
const psychologist = { id: "30", role: "psychologist" };
const externalPsychologist = { id: "35", role: "external_psychologist" };
const psychiatrist = { id: "40", role: "psychiatrist" };

function makeFlow(overrides: Record<string, unknown> = {}) {
  const flow = { id: 5, reportId: 12, patientId: 1, track: "lecturer_then_psychologist", status: "with_lecturer", recommendedAt: null, ...overrides };
  // reload() meniru pembacaan ulang setelah update bersyarat.
  return Object.assign(flow, { reload: vi.fn(async () => Object.assign(flow, flowUpdate.mock.calls.at(-1)?.[0] ?? {})) });
}

beforeEach(() => {
  vi.clearAllMocks();
  assignmentCount.mockResolvedValue(1);
  flowUpdate.mockResolvedValue([1]);
  profileFindOne.mockResolvedValue({ parentWhatsapp: "6281200000000" });
  autoAssignByRole.mockResolvedValue({ assignment: { id: 3 } });
});

describe("consultation steps", () => {
  const states = (flow: Record<string, unknown>) =>
    stepStates({ track: "lecturer_then_psychologist", recommendedAt: null, ...flow } as Parameters<typeof stepStates>[0]).map((step) => step.state);

  const referred = { recommendedAt: new Date(), externalPsychologistRecommendedAt: new Date(), psychiatristRecommendedAt: new Date() };

  it("shows the lecturer stage as current for a new referral flow", () => {
    expect(states({ status: "with_lecturer" })).toEqual(["done", "current", ...Array(7).fill("upcoming")]);
  });

  it("shows the psychologist stage as current after the internal psychologist refers", () => {
    expect(states({ status: "with_external_psychologist", recommendedAt: new Date(), externalPsychologistRecommendedAt: new Date() })).toEqual([
      ...Array(5).fill("done"),
      "current",
      ...Array(3).fill("upcoming")
    ]);
  });

  it("shows the psychiatrist stage as current after the psychologist refers", () => {
    expect(states({ status: "with_psychiatrist", ...referred })).toEqual([...Array(7).fill("done"), "current", "upcoming"]);
  });

  it("marks all referral stages skipped when the lecturer closes without referring", () => {
    expect(states({ status: "completed" })).toEqual(["done", "done", ...Array(6).fill("skipped"), "done"]);
  });

  it("marks later stages skipped when the internal psychologist closes the flow", () => {
    expect(states({ status: "completed", recommendedAt: new Date() })).toEqual([...Array(4).fill("done"), ...Array(4).fill("skipped"), "done"]);
  });

  it("marks only the psychiatrist stages skipped when the psychologist closes the flow", () => {
    expect(states({ status: "completed", recommendedAt: new Date(), externalPsychologistRecommendedAt: new Date() })).toEqual([
      ...Array(6).fill("done"),
      "skipped",
      "skipped",
      "done"
    ]);
  });

  it("marks every stage done when the psychiatrist closes the flow", () => {
    expect(states({ status: "completed", ...referred })).toEqual(Array(9).fill("done"));
  });

  it("keeps the short track unchanged", () => {
    expect(stepStates({ track: "lecturer_only", status: "completed", recommendedAt: null }).map((step) => step.state)).toEqual(["done", "done", "done"]);
  });

  it("writes a formal parent message naming the stage without screening results", () => {
    const message = parentMessage("Budi", "lecturer_then_psychologist", "with_psychologist");
    expect(message).toMatch(/^Yth\. Bapak\/Ibu, /);
    expect(message).toContain("*Konsultasi psikolog internal* (tahap 4 dari 9)");
    expect(message).toContain("Pesan ini bersifat rahasia");
    expect(message).not.toMatch(/depresi|skor|berat|ringan/i);
    expect(parentMessage("Budi", "lecturer_then_psychologist", "completed")).toContain("ananda Budi di aplikasi Kalbu telah *selesai*.");
  });
});

describe("recommendPsychologist", () => {
  it("only lets lecturers recommend", async () => {
    await expect(recommendPsychologist(psychologist, "5")).rejects.toMatchObject({ status: 403 });
  });

  it("hides flows of patients the lecturer is not assigned to", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    assignmentCount.mockResolvedValue(0);
    await expect(recommendPsychologist(lecturer, "5")).rejects.toMatchObject({ status: 404 });
    expect(autoAssignByRole).not.toHaveBeenCalled();
  });

  it("refuses referral for normal or mild results", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ track: "lecturer_only" }));
    await expect(recommendPsychologist(lecturer, "5")).rejects.toMatchObject({ status: 409, code: "RECOMMENDATION_NOT_ALLOWED" });
  });

  it("assigns a psychologist, advances the flow and queues a parent WhatsApp", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    const result = await recommendPsychologist(lecturer, "5");
    expect(autoAssignByRole).toHaveBeenCalledWith("1", "psychologist", expect.any(String));
    expect(flowUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: "with_psychologist" }), expect.objectContaining({ where: { id: 5, status: "with_lecturer" } }));
    expect(outboxCreate).toHaveBeenCalledWith({ flowId: 5, toNumber: "6281200000000", flowStatus: "with_psychologist" }, expect.anything());
    expect(result.status).toBe("with_psychologist");
  });

  it("fails when no psychologist is available and the flow does not move", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    autoAssignByRole.mockResolvedValue(null);
    assignmentFindOne.mockResolvedValue(null);
    await expect(recommendPsychologist(lecturer, "5")).rejects.toMatchObject({ status: 409, code: "NO_PSYCHOLOGIST_AVAILABLE" });
    expect(flowUpdate).not.toHaveBeenCalled();
  });

  it("rejects a concurrent second transition", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    flowUpdate.mockResolvedValue([0]);
    await expect(recommendPsychologist(lecturer, "5")).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    expect(outboxCreate).not.toHaveBeenCalled();
  });
});

describe("recommendExternalPsychologist", () => {
  it("only lets internal psychologists recommend", async () => {
    await expect(recommendExternalPsychologist(lecturer, "5")).rejects.toMatchObject({ status: 403 });
    await expect(recommendExternalPsychologist(externalPsychologist, "5")).rejects.toMatchObject({ status: 403 });
  });

  it("refuses when the flow is not at the internal psychologist stage", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_lecturer" }));
    await expect(recommendExternalPsychologist(psychologist, "5")).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    expect(autoAssignByRole).not.toHaveBeenCalled();
  });

  it("assigns a psychologist, advances the flow and queues a parent WhatsApp", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist", recommendedAt: new Date() }));
    const result = await recommendExternalPsychologist(psychologist, "5");
    expect(autoAssignByRole).toHaveBeenCalledWith("1", "external_psychologist", expect.any(String));
    expect(flowUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "with_external_psychologist", externalPsychologistRecommendedBy: 30 }),
      expect.objectContaining({ where: { id: 5, status: "with_psychologist" } })
    );
    expect(outboxCreate).toHaveBeenCalledWith({ flowId: 5, toNumber: "6281200000000", flowStatus: "with_external_psychologist" }, expect.anything());
    expect(result.status).toBe("with_external_psychologist");
  });

  it("fails when no psychologist is available and the flow does not move", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist" }));
    autoAssignByRole.mockResolvedValue(null);
    assignmentFindOne.mockResolvedValue(null);
    await expect(recommendExternalPsychologist(psychologist, "5")).rejects.toMatchObject({ status: 409, code: "NO_EXTERNAL_PSYCHOLOGIST_AVAILABLE" });
    expect(flowUpdate).not.toHaveBeenCalled();
  });
});

describe("recommendPsychiatrist", () => {
  it("only lets the psychologist (not the internal psychologist) recommend", async () => {
    await expect(recommendPsychiatrist(lecturer, "5")).rejects.toMatchObject({ status: 403 });
    await expect(recommendPsychiatrist(psychologist, "5")).rejects.toMatchObject({ status: 403 });
    await expect(recommendPsychiatrist(psychiatrist, "5")).rejects.toMatchObject({ status: 403 });
  });

  it("hides flows of patients the psychologist is not assigned to", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_external_psychologist" }));
    assignmentCount.mockResolvedValue(0);
    await expect(recommendPsychiatrist(externalPsychologist, "5")).rejects.toMatchObject({ status: 404 });
    expect(autoAssignByRole).not.toHaveBeenCalled();
  });

  it("refuses when the flow is not at the psychologist stage", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist" }));
    await expect(recommendPsychiatrist(externalPsychologist, "5")).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    expect(autoAssignByRole).not.toHaveBeenCalled();
  });

  it("assigns a psychiatrist, advances the flow and queues a parent WhatsApp", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_external_psychologist", recommendedAt: new Date(), externalPsychologistRecommendedAt: new Date() }));
    const result = await recommendPsychiatrist(externalPsychologist, "5");
    expect(autoAssignByRole).toHaveBeenCalledWith("1", "psychiatrist", expect.any(String));
    expect(flowUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "with_psychiatrist", psychiatristRecommendedBy: 35 }),
      expect.objectContaining({ where: { id: 5, status: "with_external_psychologist" } })
    );
    expect(outboxCreate).toHaveBeenCalledWith({ flowId: 5, toNumber: "6281200000000", flowStatus: "with_psychiatrist" }, expect.anything());
    expect(result.status).toBe("with_psychiatrist");
  });

  it("fails when no psychiatrist is available and the flow does not move", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_external_psychologist" }));
    autoAssignByRole.mockResolvedValue(null);
    assignmentFindOne.mockResolvedValue(null);
    await expect(recommendPsychiatrist(externalPsychologist, "5")).rejects.toMatchObject({ status: 409, code: "NO_PSYCHIATRIST_AVAILABLE" });
    expect(flowUpdate).not.toHaveBeenCalled();
  });
});

describe("completeConsultation", () => {
  it("lets the psychiatrist complete only at the psychiatrist stage", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist" }));
    await expect(completeConsultation(psychiatrist, "5")).rejects.toMatchObject({ status: 409 });
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychiatrist" }));
    await expect(completeConsultation(psychiatrist, "5")).resolves.toMatchObject({ status: "completed" });
  });

  it("lets only the professional at the current stage complete", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_lecturer" }));
    await expect(completeConsultation(psychologist, "5")).rejects.toMatchObject({ status: 409 });
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist" }));
    await expect(completeConsultation(externalPsychologist, "5")).rejects.toMatchObject({ status: 409 });
    await expect(completeConsultation(psychologist, "5")).resolves.toMatchObject({ status: "completed" });
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_external_psychologist" }));
    await expect(completeConsultation(externalPsychologist, "5")).resolves.toMatchObject({ status: "completed" });
  });

  it("still completes when the patient has no parent number (legacy account)", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ track: "lecturer_only" }));
    profileFindOne.mockResolvedValue({ parentWhatsapp: null });
    await expect(completeConsultation(lecturer, "5")).resolves.toMatchObject({ status: "completed" });
    expect(outboxCreate).not.toHaveBeenCalled();
  });
});

describe("recordDeliveryResult", () => {
  it("retries failed sends until the attempt limit, then marks them failed", async () => {
    const row = { id: 7, status: "pending", attempts: 4, update: vi.fn(async (changes: object) => Object.assign(row, changes)) };
    outboxFindByPk.mockResolvedValue(row);
    await expect(recordDeliveryResult("7", { sent: false, error: "timeout" })).resolves.toEqual({ id: 7, status: "failed" });
    expect(row.update).toHaveBeenCalledWith({ attempts: 5, status: "failed", lastError: "timeout" });
  });

  it("ignores results for messages that are no longer pending", async () => {
    const row = { id: 7, status: "sent", attempts: 0, update: vi.fn() };
    outboxFindByPk.mockResolvedValue(row);
    await expect(recordDeliveryResult("7", { sent: false })).resolves.toEqual({ id: 7, status: "sent" });
    expect(row.update).not.toHaveBeenCalled();
  });
});
