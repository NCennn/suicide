import { Op } from "sequelize";
import { beforeEach, describe, expect, it, vi } from "vitest";

const flowFindByPk = vi.fn();
const flowCreate = vi.fn();
const flowUpdate = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindOne = vi.fn();
const outboxBulkCreate = vi.fn();
const outboxFindByPk = vi.fn();
const profileFindOne = vi.fn();
const leaderFindAll = vi.fn();
const autoAssignByRole = vi.fn();
const writeAudit = vi.fn();
const noteCreate = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { count: assignmentCount, findOne: assignmentFindOne },
  CampusLeaderContact: { findAll: leaderFindAll },
  ConsultationFlow: { create: flowCreate, findByPk: flowFindByPk, update: flowUpdate },
  FollowUpNote: { create: noteCreate },
  Notification: { create: vi.fn() },
  PatientProfile: { findOne: profileFindOne },
  User: {},
  WhatsappOutbox: { bulkCreate: outboxBulkCreate, findByPk: outboxFindByPk },
  sequelize: { transaction: (callback: (transaction: object) => unknown) => callback({}) }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit }));
vi.mock("../src/services/collaborationService.js", () => ({ autoAssignByRole }));

const {
  completeConsultation,
  createFlow,
  currentProfessional,
  recommendExternalPsychologist,
  recommendPsychiatrist,
  recommendPsychologist,
  stepStates,
  updateDepressionStatus,
  whatsappMessage
} = await import("../src/services/consultationFlowService.js");
const { leaderScope } = await import("../src/services/campusLeaderService.js");

// Baris outbox ke orang tua untuk alur lama (tanpa status depresi).
const parentRow = (flowStatus: string) => ({ toNumber: "6281200000000", recipient: "parent", flowId: 5, flowStatus, depressionStatus: null, withReport: false });
const { outboxReportPdf, recordDeliveryResult, reportSummary } = await import("../src/services/whatsappOutboxService.js");

const lecturer = { id: "20", role: "lecturer" };
const psychologist = { id: "30", role: "psychologist" };
const externalPsychologist = { id: "35", role: "external_psychologist" };
const psychiatrist = { id: "40", role: "psychiatrist" };
// Catatan wajib saat merujuk atau menyelesaikan alur.
const note = "Catatan uji";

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
  leaderFindAll.mockResolvedValue([{ whatsapp: "6281300000000" }]);
  autoAssignByRole.mockResolvedValue({ assignment: { id: 3 } });
  noteCreate.mockResolvedValue({ id: 77 });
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

  it("writes a formal parent message naming the stage without screening results for legacy flows", () => {
    const message = whatsappMessage("Budi", "lecturer_then_psychologist", "with_psychologist");
    expect(message).toMatch(/^Yth\. Bapak\/Ibu, /);
    expect(message).toContain("*Konsultasi psikolog internal* (tahap 4 dari 9)");
    expect(message).toContain("Pesan ini bersifat rahasia");
    expect(message).not.toMatch(/depresi|skor|berat|ringan/i);
    expect(whatsappMessage("Budi", "lecturer_then_psychologist", "completed")).toContain("ananda Budi di aplikasi Kalbu telah *selesai*.");
  });

  it("adds the screening status (no scores) and addresses campus leaders about the student", () => {
    const message = whatsappMessage("Budi", "lecturer_only", "with_lecturer", "ringan", "campus_leader");
    expect(message).toContain("pendampingan mahasiswa Budi di aplikasi Kalbu saat ini berada pada tahap *Konsultasi dosen* (tahap 2 dari 3).");
    expect(message).toContain("Status hasil skrining: *Depresi ringan* (skrining awal, bukan diagnosis).");
    expect(message).not.toMatch(/skor/i);
  });
});

describe("campus leader recipients", () => {
  it("always includes the rectorate and adds dean/head of program only for a filled profile", () => {
    expect(leaderScope({ faculty: null, studyProgram: null })).toEqual({ [Op.or]: [{ level: "rector" }] });
    expect(leaderScope({ faculty: "Teknik", studyProgram: "Informatika" })).toEqual({
      [Op.or]: [
        { level: "rector" },
        { level: "dean", faculty: "Teknik" },
        { level: "head_of_program", faculty: "Teknik", studyProgram: "Informatika" }
      ]
    });
  });

  it("queues campus leaders only for integrated-test flows", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ depressionStatus: "sedang_berat" }));
    await recommendPsychologist(lecturer, "5", note);
    expect(outboxBulkCreate).toHaveBeenCalledWith(
      [
        { toNumber: "6281200000000", recipient: "parent", flowId: 5, flowStatus: "with_psychologist", depressionStatus: "sedang_berat", withReport: false },
        { toNumber: "6281300000000", recipient: "campus_leader", flowId: 5, flowStatus: "with_psychologist", depressionStatus: "sedang_berat", withReport: false }
      ],
      expect.anything()
    );

    vi.clearAllMocks();
    flowUpdate.mockResolvedValue([1]);
    assignmentCount.mockResolvedValue(1);
    flowFindByPk.mockResolvedValue(makeFlow());
    await recommendPsychologist(lecturer, "5", note);
    expect(leaderFindAll).not.toHaveBeenCalled();
    expect(outboxBulkCreate).toHaveBeenCalledWith([parentRow("with_psychologist")], expect.anything());
  });
});

describe("recommendPsychologist", () => {
  it("only lets lecturers recommend", async () => {
    await expect(recommendPsychologist(psychologist, "5", note)).rejects.toMatchObject({ status: 403 });
  });

  it("hides flows of patients the lecturer is not assigned to", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    assignmentCount.mockResolvedValue(0);
    await expect(recommendPsychologist(lecturer, "5", note)).rejects.toMatchObject({ status: 404 });
    expect(autoAssignByRole).not.toHaveBeenCalled();
  });

  it("lets the lecturer refer a normal or mild result and switches to the referral track", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ track: "lecturer_only" }));
    const result = await recommendPsychologist(lecturer, "5", note);
    expect(flowUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "with_psychologist", track: "lecturer_then_psychologist" }),
      expect.objectContaining({ where: { id: 5, status: "with_lecturer" } })
    );
    expect(result.track).toBe("lecturer_then_psychologist");
  });

  it("assigns a psychologist, advances the flow and queues a parent WhatsApp", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    const result = await recommendPsychologist(lecturer, "5", note);
    expect(autoAssignByRole).toHaveBeenCalledWith("1", "psychologist", expect.any(String));
    expect(flowUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: "with_psychologist" }), expect.objectContaining({ where: { id: 5, status: "with_lecturer" } }));
    expect(outboxBulkCreate).toHaveBeenCalledWith([parentRow("with_psychologist")], expect.anything());
    expect(result.status).toBe("with_psychologist");
  });

  it("fails when no psychologist is available and the flow does not move", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    autoAssignByRole.mockResolvedValue(null);
    assignmentFindOne.mockResolvedValue(null);
    await expect(recommendPsychologist(lecturer, "5", note)).rejects.toMatchObject({ status: 409, code: "NO_PSYCHOLOGIST_AVAILABLE" });
    expect(flowUpdate).not.toHaveBeenCalled();
  });

  it("rejects a concurrent second transition", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    flowUpdate.mockResolvedValue([0]);
    await expect(recommendPsychologist(lecturer, "5", note)).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    expect(outboxBulkCreate).not.toHaveBeenCalled();
  });
});

describe("recommendExternalPsychologist", () => {
  it("only lets internal psychologists recommend", async () => {
    await expect(recommendExternalPsychologist(lecturer, "5", note)).rejects.toMatchObject({ status: 403 });
    await expect(recommendExternalPsychologist(externalPsychologist, "5", note)).rejects.toMatchObject({ status: 403 });
  });

  it("refuses when the flow is not at the internal psychologist stage", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_lecturer" }));
    await expect(recommendExternalPsychologist(psychologist, "5", note)).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    expect(autoAssignByRole).not.toHaveBeenCalled();
  });

  it("assigns a psychologist, advances the flow and queues a parent WhatsApp", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist", recommendedAt: new Date() }));
    const result = await recommendExternalPsychologist(psychologist, "5", note);
    expect(autoAssignByRole).toHaveBeenCalledWith("1", "external_psychologist", expect.any(String));
    expect(flowUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "with_external_psychologist", externalPsychologistRecommendedBy: 30 }),
      expect.objectContaining({ where: { id: 5, status: "with_psychologist" } })
    );
    expect(outboxBulkCreate).toHaveBeenCalledWith([parentRow("with_external_psychologist")], expect.anything());
    expect(result.status).toBe("with_external_psychologist");
  });

  it("fails when no psychologist is available and the flow does not move", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist" }));
    autoAssignByRole.mockResolvedValue(null);
    assignmentFindOne.mockResolvedValue(null);
    await expect(recommendExternalPsychologist(psychologist, "5", note)).rejects.toMatchObject({ status: 409, code: "NO_EXTERNAL_PSYCHOLOGIST_AVAILABLE" });
    expect(flowUpdate).not.toHaveBeenCalled();
  });
});

describe("recommendPsychiatrist", () => {
  it("only lets the psychologist (not the internal psychologist) recommend", async () => {
    await expect(recommendPsychiatrist(lecturer, "5", note)).rejects.toMatchObject({ status: 403 });
    await expect(recommendPsychiatrist(psychologist, "5", note)).rejects.toMatchObject({ status: 403 });
    await expect(recommendPsychiatrist(psychiatrist, "5", note)).rejects.toMatchObject({ status: 403 });
  });

  it("hides flows of patients the psychologist is not assigned to", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_external_psychologist" }));
    assignmentCount.mockResolvedValue(0);
    await expect(recommendPsychiatrist(externalPsychologist, "5", note)).rejects.toMatchObject({ status: 404 });
    expect(autoAssignByRole).not.toHaveBeenCalled();
  });

  it("refuses when the flow is not at the psychologist stage", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist" }));
    await expect(recommendPsychiatrist(externalPsychologist, "5", note)).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    expect(autoAssignByRole).not.toHaveBeenCalled();
  });

  it("assigns a psychiatrist, advances the flow and queues a parent WhatsApp", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_external_psychologist", recommendedAt: new Date(), externalPsychologistRecommendedAt: new Date() }));
    const result = await recommendPsychiatrist(externalPsychologist, "5", note);
    expect(autoAssignByRole).toHaveBeenCalledWith("1", "psychiatrist", expect.any(String));
    expect(flowUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "with_psychiatrist", psychiatristRecommendedBy: 35 }),
      expect.objectContaining({ where: { id: 5, status: "with_external_psychologist" } })
    );
    expect(outboxBulkCreate).toHaveBeenCalledWith([parentRow("with_psychiatrist")], expect.anything());
    expect(result.status).toBe("with_psychiatrist");
  });

  it("fails when no psychiatrist is available and the flow does not move", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_external_psychologist" }));
    autoAssignByRole.mockResolvedValue(null);
    assignmentFindOne.mockResolvedValue(null);
    await expect(recommendPsychiatrist(externalPsychologist, "5", note)).rejects.toMatchObject({ status: 409, code: "NO_PSYCHIATRIST_AVAILABLE" });
    expect(flowUpdate).not.toHaveBeenCalled();
  });
});

describe("required referral and completion notes", () => {
  it("stores the referral note as a follow-up note on the flow's report, without its text in the audit log", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    await recommendPsychologist(lecturer, "5", note);
    expect(noteCreate).toHaveBeenCalledWith(
      { reportId: 12, patientId: 1, authorId: 20, status: "psychologist_referral", note },
      expect.objectContaining({ transaction: expect.anything() })
    );
    expect(writeAudit).toHaveBeenCalledWith(expect.objectContaining({ action: "care.follow_up.created", targetId: "77", metadata: { status: "psychologist_referral" } }));
    expect(JSON.stringify(writeAudit.mock.calls)).not.toContain(note);
  });

  it("stores the completion note with the completed status", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychiatrist" }));
    await completeConsultation(psychiatrist, "5", note);
    expect(noteCreate).toHaveBeenCalledWith(expect.objectContaining({ status: "completed", note }), expect.anything());
  });

  it("rejects legacy flows without a questionnaire report before assigning anyone", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ reportId: null }));
    await expect(recommendPsychologist(lecturer, "5", note)).rejects.toMatchObject({ status: 409, code: "CONSULTATION_NOTE_UNAVAILABLE" });
    await expect(completeConsultation(lecturer, "5", note)).rejects.toMatchObject({ status: 409, code: "CONSULTATION_NOTE_UNAVAILABLE" });
    expect(autoAssignByRole).not.toHaveBeenCalled();
    expect(flowUpdate).not.toHaveBeenCalled();
    expect(noteCreate).not.toHaveBeenCalled();
  });

  it("does not store a note when the transition loses a race", async () => {
    flowFindByPk.mockResolvedValue(makeFlow());
    flowUpdate.mockResolvedValue([0]);
    await expect(recommendPsychologist(lecturer, "5", note)).rejects.toMatchObject({ status: 409 });
    expect(noteCreate).not.toHaveBeenCalled();
  });
});

describe("currentProfessional", () => {
  it("names the assigned professional whose role handles the current stage", async () => {
    assignmentFindOne.mockResolvedValue({ professional: { id: 30, fullName: "Dr. Dicka", role: "psychologist", email: "x@kampus.ac.id" } });
    await expect(currentProfessional(1, "with_psychologist")).resolves.toEqual({ fullName: "Dr. Dicka", role: "psychologist" });
    expect(assignmentFindOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { patientId: 1, status: "active" },
        include: [expect.objectContaining({ as: "professional", where: { role: "psychologist" } })]
      })
    );
  });

  it("returns null when the stage has no active assignment or the flow is completed", async () => {
    assignmentFindOne.mockResolvedValue(null);
    await expect(currentProfessional(1, "with_lecturer")).resolves.toBeNull();
    assignmentFindOne.mockClear();
    await expect(currentProfessional(1, "completed")).resolves.toBeNull();
    expect(assignmentFindOne).not.toHaveBeenCalled();
  });
});

describe("completeConsultation", () => {
  it("lets the psychiatrist complete only at the psychiatrist stage", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist" }));
    await expect(completeConsultation(psychiatrist, "5", note)).rejects.toMatchObject({ status: 409 });
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychiatrist" }));
    await expect(completeConsultation(psychiatrist, "5", note)).resolves.toMatchObject({ status: "completed" });
  });

  it("lets only the professional at the current stage complete", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_lecturer" }));
    await expect(completeConsultation(psychologist, "5", note)).rejects.toMatchObject({ status: 409 });
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist" }));
    await expect(completeConsultation(externalPsychologist, "5", note)).rejects.toMatchObject({ status: 409 });
    await expect(completeConsultation(psychologist, "5", note)).resolves.toMatchObject({ status: "completed" });
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_external_psychologist" }));
    await expect(completeConsultation(externalPsychologist, "5", note)).resolves.toMatchObject({ status: "completed" });
  });

  it("still completes when the patient has no parent number (legacy account)", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ track: "lecturer_only" }));
    profileFindOne.mockResolvedValue({ parentWhatsapp: null });
    await expect(completeConsultation(lecturer, "5", note)).resolves.toMatchObject({ status: "completed" });
    expect(outboxBulkCreate).not.toHaveBeenCalled();
  });
});

describe("updateDepressionStatus", () => {
  it("only lets internal psychologists, psychologists and psychiatrists change the status", async () => {
    await expect(updateDepressionStatus(lecturer, "5", "ringan")).rejects.toMatchObject({ status: 403 });
    expect(flowFindByPk).not.toHaveBeenCalled();
  });

  it("refuses legacy flows that have no status (no consent to share it)", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist", depressionStatus: null }));
    await expect(updateDepressionStatus(psychologist, "5", "sedang_berat")).rejects.toMatchObject({ status: 409, code: "DEPRESSION_STATUS_UNAVAILABLE" });
    expect(flowUpdate).not.toHaveBeenCalled();
  });

  it("updates conditionally, re-notifies parent and campus leaders, and logs who changed what", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist", depressionStatus: "ringan" }));
    profileFindOne.mockResolvedValue({ parentWhatsapp: "6281200000000", faculty: "Teknik", studyProgram: "Informatika" });
    const result = await updateDepressionStatus(psychologist, "5", "sedang_berat");
    expect(flowUpdate).toHaveBeenCalledWith({ depressionStatus: "sedang_berat" }, expect.objectContaining({ where: { id: 5, depressionStatus: "ringan" } }));
    expect(leaderFindAll).toHaveBeenCalledWith(expect.objectContaining({ where: leaderScope({ faculty: "Teknik", studyProgram: "Informatika" }) }));
    expect(outboxBulkCreate).toHaveBeenCalledWith(
      [
        { toNumber: "6281200000000", recipient: "parent", flowId: 5, flowStatus: "with_psychologist", depressionStatus: "sedang_berat", withReport: false },
        { toNumber: "6281300000000", recipient: "campus_leader", flowId: 5, flowStatus: "with_psychologist", depressionStatus: "sedang_berat", withReport: false }
      ],
      expect.anything()
    );
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ actorUserId: "30", action: "consultation.depression_status_changed", metadata: { from: "ringan", to: "sedang_berat" } })
    );
    expect(result.depressionStatus).toBe("sedang_berat");
  });

  it("rejects a concurrent change and hides unassigned patients", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ depressionStatus: "ringan" }));
    flowUpdate.mockResolvedValue([0]);
    await expect(updateDepressionStatus(psychiatrist, "5", "tidak_depresi")).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    expect(outboxBulkCreate).not.toHaveBeenCalled();
    assignmentCount.mockResolvedValue(0);
    await expect(updateDepressionStatus(psychiatrist, "5", "tidak_depresi")).rejects.toMatchObject({ status: 404 });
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

describe("WhatsApp report PDF", () => {
  it("attaches the PDF only to the messages queued right after the test", async () => {
    flowCreate.mockResolvedValue(makeFlow({ status: "with_lecturer", depressionStatus: "ringan" }));
    await createFlow({ reportId: 12, videoSessionId: 7 }, 1, { status: "ringan", track: "lecturer_only" }, {} as never);
    const rows = outboxBulkCreate.mock.calls[0][0] as Array<{ recipient: string; withReport: boolean }>;
    expect(rows.map((row) => [row.recipient, row.withReport])).toEqual([
      ["parent", true],
      ["campus_leader", true]
    ]);
  });

  it("summarises name, test date, screening status and stage without scores", () => {
    expect(reportSummary("Budi", "lecturer_only", "with_lecturer", "ringan", new Date("2026-10-22T20:00:00Z"))).toEqual([
      ["Nama mahasiswa", "Budi"],
      ["Tanggal tes", "23 Oktober 2026"],
      ["Status hasil skrining", "Depresi ringan (skrining awal, bukan diagnosis)"],
      ["Tahap pendampingan", "Konsultasi dosen (tahap 2 dari 3)"]
    ]);
  });

  it("renders a PDF for pending report messages and hides everything else", async () => {
    const flow = { track: "lecturer_only", createdAt: new Date("2026-10-23T03:00:00Z"), patient: { fullName: "Budi" } };
    const row = { id: 7, withReport: true, status: "pending", flowStatus: "with_lecturer", depressionStatus: "ringan", ConsultationFlow: flow };
    outboxFindByPk.mockResolvedValue(row);
    const pdf = await outboxReportPdf("7");
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    outboxFindByPk.mockResolvedValue({ ...row, withReport: false });
    await expect(outboxReportPdf("7")).rejects.toMatchObject({ status: 404 });
    outboxFindByPk.mockResolvedValue({ ...row, status: "sent" });
    await expect(outboxReportPdf("7")).rejects.toMatchObject({ status: 404 });
  });
});
