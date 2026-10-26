import { Op } from "sequelize";
import { beforeEach, describe, expect, it, vi } from "vitest";

const flowFindByPk = vi.fn();
const flowCreate = vi.fn();
const flowUpdate = vi.fn();
const flowFindAll = vi.fn();
const flowCount = vi.fn();
const changeCreate = vi.fn();
const changeFindAll = vi.fn();
const assignmentCount = vi.fn();
const assignmentFindOne = vi.fn();
const outboxBulkCreate = vi.fn();
const outboxFindByPk = vi.fn();
const outboxFindAll = vi.fn();
const outboxCount = vi.fn();
const outboxCreate = vi.fn();
const memberFindAll = vi.fn();
const messageFindOne = vi.fn();
const userFindByPk = vi.fn();
const videoFindByPk = vi.fn();
const getVideoSessionForPatient = vi.fn();
const getQuestionnaireReportForPatient = vi.fn();
const profileFindOne = vi.fn();
const leaderFindAll = vi.fn();
const autoAssignByRole = vi.fn();
const writeAudit = vi.fn();
const noteCreate = vi.fn();

vi.mock("../src/models/index.js", () => ({
  Assignment: { count: assignmentCount, findOne: assignmentFindOne },
  CampusLeaderContact: { findAll: leaderFindAll },
  ConsultationFlow: { count: flowCount, create: flowCreate, findAll: flowFindAll, findByPk: flowFindByPk, update: flowUpdate },
  ConversationMember: { findAll: memberFindAll },
  DepressionStatusChange: { create: changeCreate, findAll: changeFindAll },
  FollowUpNote: { create: noteCreate },
  Message: { findOne: messageFindOne },
  Notification: { create: vi.fn() },
  PatientProfile: { findOne: profileFindOne },
  User: { findByPk: userFindByPk },
  VideoSession: { findByPk: videoFindByPk },
  WhatsappOutbox: { bulkCreate: outboxBulkCreate, count: outboxCount, create: outboxCreate, findAll: outboxFindAll, findByPk: outboxFindByPk },
  sequelize: { transaction: (callback: (transaction: object) => unknown) => callback({}) }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit }));
vi.mock("../src/services/collaborationService.js", () => ({ autoAssignByRole }));
vi.mock("../src/services/videoService.js", () => ({
  fullReportConsentPolicies: ["kalbu-video-consent-v0.5", "kalbu-video-consent-v0.6"],
  getVideoSessionForPatient
}));
vi.mock("../src/services/questionnaireService.js", () => ({ getActiveQuestionnaire: vi.fn(async () => null), getQuestionnaireReportForPatient }));

const {
  completeConsultation,
  createFlow,
  currentProfessional,
  listDepressionStatusChanges,
  recommendExternalPsychologist,
  recommendPsychiatrist,
  recommendPsychologist,
  requireNoActiveConsultation,
  stepStates,
  updateDepressionStatus,
  whatsappMessage
} = await import("../src/services/consultationFlowService.js");
const { leaderScope } = await import("../src/services/campusLeaderService.js");

// Baris outbox ke orang tua untuk alur lama (tanpa status depresi).
const parentRow = (flowStatus: string) => ({ toNumber: "6281200000000", recipient: "parent", flowId: 5, flowStatus, depressionStatus: null, withReport: false });
const { enqueueUnreadReminders, listPendingMessages, outboxReportData, outboxReportPdf, professionalMessage, recordDeliveryResult, reportSummary } = await import(
  "../src/services/whatsappOutboxService.js"
);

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
  changeCreate.mockResolvedValue({ id: 9 });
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

  it("writes a formal parent message listing the student and stage without screening results for legacy flows", () => {
    const message = whatsappMessage("Budi", "lecturer_then_psychologist", "with_psychologist");
    expect(message).toBe(
      "Yth. Bapak/Ibu, kami informasikan bahwa pendampingan mahasiswa di aplikasi Kalbu atas nama:\n\n" +
        "Nama: ananda Budi\nTahap: Konsultasi psikolog internal\n\n" +
        "Pesan ini bersifat rahasia dan dikirim otomatis, mohon tidak dibalas."
    );
    expect(message).not.toMatch(/depresi|skor|berat|ringan/i);
    expect(whatsappMessage("Budi", "lecturer_then_psychologist", "completed")).toContain("\nTahap: Selesai\n");
  });

  it("adds the screening status (no scores) and addresses campus leaders about the student", () => {
    const message = whatsappMessage("Budi", "lecturer_only", "with_lecturer", "ringan", "campus_leader");
    expect(message).toContain("\n\nNama: Budi\nTahap: Konsultasi dosen\nStatus hasil skrining: Depresi ringan (skrining awal, bukan diagnosis)\n\n");
    expect(message).not.toMatch(/skor/i);
  });

  it("names the professional for the message's stage, or the one who closed the case", async () => {
    const flow = { track: "lecturer_only", patientId: 1, completedBy: 30, patient: { fullName: "Budi" } };
    const row = { toNumber: "6281200000000", withReport: false, depressionStatus: "ringan", recipient: "parent", ConsultationFlow: flow };
    outboxFindAll.mockResolvedValue([
      { ...row, id: 1, flowStatus: "with_lecturer" },
      { ...row, id: 2, flowStatus: "completed" }
    ]);
    assignmentFindOne.mockResolvedValue({ professional: { fullName: "Bu Ani", role: "lecturer" } });
    userFindByPk.mockResolvedValue({ fullName: "Pak Rudi, M.Psi." });
    const [ongoing, closed] = await listPendingMessages(10);
    expect(ongoing.body).toContain("\nTahap: Konsultasi dosen\nProfesional pendamping: Bu Ani\nStatus hasil skrining");
    expect(closed.body).toContain("\nTahap: Selesai\nProfesional pendamping: Pak Rudi, M.Psi.\nStatus hasil skrining");
    expect(userFindByPk).toHaveBeenCalledWith(30, expect.anything());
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

describe("one test per consultation period", () => {
  it("blocks a new test while an earlier test's flow is open, ignoring closed flows and legacy flows without a report", async () => {
    flowCount.mockResolvedValue(1);
    await expect(requireNoActiveConsultation(1)).rejects.toMatchObject({ status: 409, code: "CONSULTATION_IN_PROGRESS" });
    expect(flowCount).toHaveBeenCalledWith({ where: { patientId: 1, status: { [Op.ne]: "completed" }, reportId: { [Op.ne]: null } }, transaction: undefined });
    flowCount.mockResolvedValue(0);
    await expect(requireNoActiveConsultation(1)).resolves.toBeUndefined();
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
    await expect(updateDepressionStatus(lecturer, "5", "ringan", note)).rejects.toMatchObject({ status: 403 });
    expect(flowFindByPk).not.toHaveBeenCalled();
  });

  it("refuses legacy flows that have no status (no consent to share it)", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist", depressionStatus: null }));
    await expect(updateDepressionStatus(psychologist, "5", "sedang_berat", note)).rejects.toMatchObject({ status: 409, code: "DEPRESSION_STATUS_UNAVAILABLE" });
    expect(flowUpdate).not.toHaveBeenCalled();
  });

  it("stores the reason with the change, sends that change's review report to parent and campus leaders, and logs who changed what", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychologist", depressionStatus: "ringan" }));
    profileFindOne.mockResolvedValue({ parentWhatsapp: "6281200000000", faculty: "Teknik", studyProgram: "Informatika" });
    const result = await updateDepressionStatus(psychologist, "5", "sedang_berat", note);
    expect(flowUpdate).toHaveBeenCalledWith({ depressionStatus: "sedang_berat" }, expect.objectContaining({ where: { id: 5, depressionStatus: "ringan" } }));
    expect(changeCreate).toHaveBeenCalledWith({ flowId: 5, fromStatus: "ringan", toStatus: "sedang_berat", note, changedBy: 30 }, expect.anything());
    expect(leaderFindAll).toHaveBeenCalledWith(expect.objectContaining({ where: leaderScope({ faculty: "Teknik", studyProgram: "Informatika" }) }));
    expect(outboxBulkCreate).toHaveBeenCalledWith(
      [
        { toNumber: "6281200000000", recipient: "parent", flowId: 5, flowStatus: "with_psychologist", depressionStatus: "sedang_berat", withReport: true, statusChangeId: 9 },
        { toNumber: "6281300000000", recipient: "campus_leader", flowId: 5, flowStatus: "with_psychologist", depressionStatus: "sedang_berat", withReport: true, statusChangeId: 9 }
      ],
      expect.anything()
    );
    // Isi alasan tidak masuk audit log.
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ actorUserId: "30", action: "consultation.depression_status_changed", metadata: { from: "ringan", to: "sedang_berat" } })
    );
    expect(result.depressionStatus).toBe("sedang_berat");
  });

  it("only lets the professional at the current stage change it, not one who already referred the patient onward", async () => {
    for (const status of ["with_external_psychologist", "with_psychiatrist", "completed", "with_lecturer"]) {
      flowFindByPk.mockResolvedValue(makeFlow({ status, depressionStatus: "ringan", externalPsychologistRecommendedAt: new Date() }));
      await expect(updateDepressionStatus(psychologist, "5", "sedang_berat", note)).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    }
    expect(flowUpdate).not.toHaveBeenCalled();
    expect(changeCreate).not.toHaveBeenCalled();
    expect(outboxBulkCreate).not.toHaveBeenCalled();
  });

  it("rejects a concurrent change without storing its reason, and hides unassigned patients", async () => {
    flowFindByPk.mockResolvedValue(makeFlow({ status: "with_psychiatrist", depressionStatus: "ringan" }));
    flowUpdate.mockResolvedValue([0]);
    await expect(updateDepressionStatus(psychiatrist, "5", "tidak_depresi", note)).rejects.toMatchObject({ status: 409, code: "CONSULTATION_STATUS_CHANGED" });
    expect(changeCreate).not.toHaveBeenCalled();
    expect(outboxBulkCreate).not.toHaveBeenCalled();
    assignmentCount.mockResolvedValue(0);
    await expect(updateDepressionStatus(psychiatrist, "5", "tidak_depresi", note)).rejects.toMatchObject({ status: 404 });
  });

  it("lists the recorded changes with their reasons per test report for Riwayat tes, newest first", async () => {
    flowFindAll.mockResolvedValue([{ id: 5, reportId: 12 }]);
    const createdAt = new Date("2026-10-24T12:20:00Z");
    changeFindAll.mockResolvedValue([
      { id: 9, flowId: 5, fromStatus: "ringan", toStatus: "sedang_berat", note, createdAt, professional: { fullName: "dr. Sari", role: "psychiatrist" } }
    ]);
    expect(await listDepressionStatusChanges("1")).toEqual([
      { id: 9, reportId: 12, from: "ringan", to: "sedang_berat", note, changedAt: createdAt, changedBy: { fullName: "dr. Sari", role: "psychiatrist" } }
    ]);
    expect(flowFindAll).toHaveBeenCalledWith(expect.objectContaining({ where: { patientId: "1" } }));
    expect(changeFindAll).toHaveBeenCalledWith(expect.objectContaining({ where: { flowId: { [Op.in]: [5] } } }));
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

  it("summarises name, test date, screening status, stage and professional without scores", () => {
    expect(reportSummary("Budi", "lecturer_only", "with_lecturer", "ringan", new Date("2026-10-22T20:00:00Z"), "Bu Ani")).toEqual([
      ["Nama mahasiswa", "Budi"],
      ["Tanggal tes", "23 Oktober 2026"],
      ["Status hasil skrining", "Depresi ringan (skrining awal, bukan diagnosis)"],
      ["Tahap pendampingan", "Konsultasi dosen (tahap 2 dari 3)"],
      ["Profesional pendamping", "Bu Ani"]
    ]);
    expect(reportSummary("Budi", "lecturer_only", "with_lecturer", "ringan", new Date(), null).at(-1)).toEqual(["Profesional pendamping", "Belum ditetapkan"]);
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

describe("full test report for parents and campus leaders", () => {
  const flow = { patientId: 1, reportId: 12, videoSessionId: 7, track: "lecturer_only", completedBy: null, patient: { fullName: "Budi" } };
  const row = { id: 3, withReport: true, status: "pending", toNumber: "6281200000000", flowStatus: "with_lecturer", depressionStatus: "ringan", recipient: "parent", ConsultationFlow: flow };

  const consultation = { status: "with_lecturer", professional: { fullName: "Bu Ani", role: "lecturer" } };
  const change = { id: 9, reportId: 12, from: "sedang_berat", to: "ringan", note: "Afek stabil di rekaman.", changedAt: "2026-10-24T05:00:00.000Z", changedBy: null };
  const video = {
    id: 7,
    recordedAt: "2026-10-24T03:00:00.000Z",
    transcript: "isi ucapan",
    screeningReport: { results: [] },
    expressionSummary: { Sedih: 3 },
    consultation,
    reportId: 12,
    statusChanges: [change]
  };

  beforeEach(() => {
    getVideoSessionForPatient.mockResolvedValue(video);
    getQuestionnaireReportForPatient.mockResolvedValue({ id: 12, results: [] });
    userFindByPk.mockResolvedValue({ fullName: "Budi", email: "budi@kampus.ac.id" });
    profileFindOne.mockResolvedValue({ studentId: "2201", university: "Universitas Kalbu", sex: "male", phone: null });
  });

  it("is sent only for tests taken under a consent that covers it (v0.5 and later)", async () => {
    outboxFindAll.mockResolvedValue([row]);
    outboxFindByPk.mockResolvedValue(row);
    videoFindByPk.mockResolvedValue({ consentPolicyVersion: "kalbu-video-consent-v0.4" });
    expect((await listPendingMessages(10))[0]).toMatchObject({ withReport: true, fullReport: false });
    await expect(outboxReportData("3")).rejects.toMatchObject({ status: 404 });

    for (const consentPolicyVersion of ["kalbu-video-consent-v0.5", "kalbu-video-consent-v0.6"]) {
      videoFindByPk.mockResolvedValue({ consentPolicyVersion });
      expect((await listPendingMessages(10))[0]).toMatchObject({ withReport: true, fullReport: true });
    }
  });

  it("returns what the patient sees after the test, without the transcript or other video-derived data", async () => {
    outboxFindByPk.mockResolvedValue(row);
    videoFindByPk.mockResolvedValue({ consentPolicyVersion: "kalbu-video-consent-v0.6" });

    const data = await outboxReportData("3");
    expect(data.session).toEqual({ id: 7, recordedAt: "2026-10-24T03:00:00.000Z", consultation, reportId: 12 });
    expect(data.report).toEqual({ id: 12, results: [] });
    expect(data.patient).toEqual({ fullName: "Budi", email: "budi@kampus.ac.id", studentId: "2201", university: "Universitas Kalbu", sex: "male", phone: null });
    expect(data.statusChange).toBeNull();
    expect(getQuestionnaireReportForPatient).toHaveBeenCalledWith(null, "1", "12");

    outboxFindByPk.mockResolvedValue({ ...row, status: "sent" });
    await expect(outboxReportData("3")).rejects.toMatchObject({ status: 404 });
  });

  it("sends the status change's review report with the professional's note, without DASS-21 or video-derived data", async () => {
    outboxFindByPk.mockResolvedValue({ ...row, statusChangeId: 9 });
    // Catatan ikut untuk semua tes dengan laporan lengkap (v0.5 dan v0.6, keputusan R).
    for (const consentPolicyVersion of ["kalbu-video-consent-v0.5", "kalbu-video-consent-v0.6"]) {
      videoFindByPk.mockResolvedValue({ consentPolicyVersion });
      const data = await outboxReportData("3");
      expect(data).toMatchObject({ report: null, questionnaire: null, statusChange: change });
      expect(data.session).toEqual({ id: 7, recordedAt: "2026-10-24T03:00:00.000Z", consultation, reportId: 12 });
    }
    expect(getQuestionnaireReportForPatient).not.toHaveBeenCalled();

    outboxFindByPk.mockResolvedValue({ ...row, statusChangeId: 10 });
    await expect(outboxReportData("3")).rejects.toMatchObject({ status: 404 });
  });
});

describe("professional WhatsApp notifications", () => {
  const whatsapp = "6281400000000";
  const joinedAt = new Date("2026-10-01T00:00:00Z");
  const now = new Date("2026-10-24T12:00:00Z");

  it("only asks the professional to open the app, without patient or chat data", async () => {
    outboxFindAll.mockResolvedValue([{ id: 8, toNumber: whatsapp, recipient: "professional", kind: "new_patient", flowStatus: null }]);
    const [message] = await listPendingMessages(10);
    expect(message).toEqual({ id: 8, to: whatsapp, withReport: false, fullReport: false, body: professionalMessage("new_patient") });
    expect(message.body).toContain("pasien baru");
    expect(professionalMessage("unread_message")).toContain("belum Anda baca lebih dari 1 jam");
  });

  it("queues one reminder per unread streak older than an hour, at most every 5 minutes", async () => {
    const lastReadAt = new Date("2026-10-24T09:00:00Z");
    const oldest = { createdAt: new Date("2026-10-24T10:00:00Z") };
    memberFindAll.mockResolvedValue([
      { userId: 20, conversationId: 50, joinedAt, lastReadAt, User: { whatsapp } },
      { userId: 20, conversationId: 51, joinedAt, lastReadAt: null, User: { whatsapp } }
    ]);
    messageFindOne.mockResolvedValue(oldest);
    // Percakapan 51 sudah diingatkan sejak pesan tertua yang belum dibaca.
    outboxCount.mockResolvedValueOnce(0).mockResolvedValueOnce(1);

    await expect(enqueueUnreadReminders(now)).resolves.toBe(1);
    expect(messageFindOne.mock.calls[0][0].where).toEqual({
      conversationId: 50,
      senderId: { [Op.ne]: 20 },
      createdAt: { [Op.gt]: lastReadAt, [Op.lte]: new Date("2026-10-24T11:00:00Z") }
    });
    // Belum pernah dibuka: dihitung sejak bergabung.
    expect(messageFindOne.mock.calls[1][0].where.createdAt[Op.gt]).toBe(joinedAt);
    expect(outboxCount.mock.calls[0][0].where).toEqual({ kind: "unread_message", userId: 20, conversationId: 50, createdAt: { [Op.gte]: oldest.createdAt } });
    expect(outboxCreate).toHaveBeenCalledTimes(1);
    expect(outboxCreate).toHaveBeenCalledWith({ toNumber: whatsapp, recipient: "professional", kind: "unread_message", userId: 20, conversationId: 50 });

    await expect(enqueueUnreadReminders(new Date(now.getTime() + 60_000))).resolves.toBe(0);
    expect(memberFindAll).toHaveBeenCalledTimes(1);
  });

  it("queues nothing when no message has been unread for an hour", async () => {
    memberFindAll.mockResolvedValue([{ userId: 20, conversationId: 50, joinedAt, lastReadAt: null, User: { whatsapp } }]);
    messageFindOne.mockResolvedValue(null);
    await expect(enqueueUnreadReminders(new Date(now.getTime() + 10 * 60_000))).resolves.toBe(0);
    expect(outboxCount).not.toHaveBeenCalled();
    expect(outboxCreate).not.toHaveBeenCalled();
  });
});
