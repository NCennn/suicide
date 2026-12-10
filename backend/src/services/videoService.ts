import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createInterface } from "node:readline";
import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { env } from "../config/env.js";
import {
  Consent,
  DepressionStatusChange,
  PatientProfile,
  User,
  VideoSession,
  depressionStatuses,
  sequelize,
  type DepressionStatus
} from "../models/index.js";
import { writeAudit } from "./auditService.js";
import { uploadLimiter, writePrivateMedia } from "./mediaStorage.js";
import { enqueueScreeningWhatsapp } from "./screeningWhatsappService.js";
import type { BrowserScreeningResult, Phq9Input, RecordedVideoInput } from "../validators/videoValidators.js";
import type { Phq9Result } from "../models/videoSession.js";
import { isSimulatedScreening, simulateScreening } from "./screeningSimulation.js";

// v0.2: persetujuan mencakup transkrip suara (on-device, atau layanan cloud browser bila tidak tersedia).
// v0.3: rekaman dapat diputar oleh profesional yang ditugaskan kepada pasien.
// v0.4: rekaman = tahap 1 tes terpadu; status hasil tes dikirim ke WhatsApp orang tua/wali.
// v0.5: yang dikirim adalah laporan hasil tes yang sama dengan di aplikasi, tanpa indikator video, rekaman, dan transkrip.
// v0.6: setelah status diperbarui profesional, yang dikirim adalah laporan peninjauan berisi status baru dan alasan perubahan.
// v0.7: admin juga dapat membaca semua data pasien, termasuk laporan, rekaman, dan transkrip (hanya baca).
// v0.8: tanpa DASS-21; hasil tes (kelas risiko) ditetapkan model dari rekaman video dan dikirim ke orang tua.
// v0.9: PHQ-9 setelah rekaman; jawaban dan skor tersimpan untuk pasien, pendamping yang berwenang, dan admin.
const videoConsentPolicy = "kalbu-video-consent-v0.9";
export const fullReportConsentPolicies = ["kalbu-video-consent-v0.5", "kalbu-video-consent-v0.6", "kalbu-video-consent-v0.7", "kalbu-video-consent-v0.8", videoConsentPolicy];

export async function grantVideoConsent(userId: string) {
  const consent = await Consent.create({
    userId,
    type: "video",
    policyVersion: videoConsentPolicy,
    status: "granted"
  });
  await writeAudit({ actorUserId: userId, action: "consent.video.granted", targetType: "consent", targetId: consent.id });
  return consent;
}

export async function startVideoSession(userId: string) {
  const consent = await Consent.findOne({
    where: { userId, type: "video", status: "granted", policyVersion: videoConsentPolicy },
    order: [["decidedAt", "DESC"]]
  });
  if (!consent) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Video consent is required");
  }
  const profile = await PatientProfile.findOne({ where: { userId }, attributes: ["parentWhatsapp", "age", "activity"] });
  if (!profile?.parentWhatsapp) {
    throw new HttpError(409, "PARENT_WHATSAPP_REQUIRED", "Parent WhatsApp number is required before the test");
  }
  if (!profile.age || !profile.activity?.trim()) {
    throw new HttpError(409, "PROFILE_INCOMPLETE", "Lengkapi umur dan aktivitas di profil sebelum mengikuti tes.");
  }

  const session = await VideoSession.create({ userId, consentPolicyVersion: consent.policyVersion });
  await writeAudit({ actorUserId: userId, action: "video.session.started", targetType: "video_session", targetId: session.id });
  return session;
}

export async function recordVideoSession(userId: string, sessionId: string, input: RecordedVideoInput) {
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recording" } });
  if (!session) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }

  await session.update({ status: "recorded", ...input, recordedAt: new Date() });
  await writeAudit({ actorUserId: userId, action: "video.session.recorded", targetType: "video_session", targetId: session.id });
  return session;
}

export async function storeVideoMedia(userId: string, sessionId: string, mimeType: string, request: Readable, contentLength?: number) {
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recording" } });
  if (!session) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }
  if (!mimeType.startsWith("video/") || contentLength === 0 || (contentLength ?? 0) > env.mediaMaxUploadBytes) {
    throw new HttpError(400, "INVALID_VIDEO_MEDIA", "A non-empty video file is required");
  }

  const storageKey = `${userId}/${sessionId}-${randomUUID()}.video`;
  const byteSize = await writePrivateMedia(request, storageKey);
  await session.update({ mimeType, byteSize, storageKey });

  await writeAudit({ actorUserId: userId, action: "video.media.stored", targetType: "video_session", targetId: session.id });
  return session;
}

function partialMediaPath(userId: string, sessionId: string) {
  return path.join(path.resolve(process.cwd(), env.mediaStoragePath), `${userId}`, `${sessionId}.partial`);
}

const advancing = new Set<string>();

export async function storeVideoChunk(userId: string, sessionId: string, mimeType: string, request: Readable, contentLength?: number) {
  if (!env.screeningDir) {
    throw new HttpError(404, "SCREENING_DISABLED", "Screening is disabled");
  }
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recording" } });
  if (!session) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }
  if (!mimeType.startsWith("video/") || contentLength === 0 || (contentLength ?? 0) > env.mediaMaxUploadBytes) {
    throw new HttpError(400, "INVALID_VIDEO_MEDIA", "A non-empty video chunk is required");
  }
  const partial = partialMediaPath(userId, session.id);
  await mkdir(path.dirname(partial), { recursive: true, mode: 0o700 });
  const stored = { bytes: await stat(partial).then((s) => s.size, () => 0) };
  try {
    await pipeline(request, uploadLimiter(stored), createWriteStream(partial, { flags: "a", mode: 0o600 }));
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
  if (!advancing.has(session.id)) {
    advancing.add(session.id);
    void askWorker({ session: session.id, path: partial })
      .then((reply) => reply.error && console.error("screening chunk failed", reply.error))
      .finally(() => advancing.delete(session.id));
  }
}

export async function submitVideoPhq9(userId: string, sessionId: string, input: Phq9Input) {
  const session = await findMyRecordedSession(userId, sessionId);
  if (!session.storageKey) throw new HttpError(409, "VIDEO_REQUIRED", "Rekaman harus disimpan sebelum PHQ-9.");
  if (session.consentPolicyVersion !== videoConsentPolicy) {
    throw new HttpError(409, "PHQ9_CONSENT_REQUIRED", "PHQ-9 hanya tersedia untuk sesi dengan persetujuan tes terbaru.");
  }
  const sameAnswers = (result: Phq9Result) =>
    result.version === input.version && result.answers.length === input.answers.length &&
    result.answers.every((answer, index) => answer === input.answers[index]);
  if (session.phq9 && sameAnswers(session.phq9)) return session.phq9;
  if (session.phq9 || session.screeningReport) {
    throw new HttpError(409, "PHQ9_ALREADY_SUBMITTED", "Jawaban PHQ-9 untuk sesi ini sudah dikirim.");
  }
  const phq9: Phq9Result = {
    version: input.version,
    answers: input.answers,
    totalScore: input.answers.reduce((sum, answer) => sum + answer, 0),
    submittedAt: new Date().toISOString()
  };
  const [saved] = await VideoSession.update({ phq9 }, {
    where: { id: session.id, userId, status: "recorded", phq9: { [Op.is]: null }, screeningReport: { [Op.is]: null } }
  });
  if (!saved) {
    const current = await findMyRecordedSession(userId, sessionId);
    if (current.phq9 && sameAnswers(current.phq9)) return current.phq9;
    throw new HttpError(409, "PHQ9_ALREADY_SUBMITTED", "Jawaban PHQ-9 untuk sesi ini sudah dikirim.");
  }
  await writeAudit({ actorUserId: userId, action: "video.phq9.submitted", targetType: "video_session", targetId: session.id });
  return phq9;
}

export function listMyVideoSessions(userId: string) {
  return VideoSession.findAll({
    where: { userId },
    attributes: ["id", "status", "mimeType", "durationMs", "byteSize", "startedAt", "recordedAt", "screeningReport", "depressionStatus"],
    order: [["createdAt", "DESC"]]
  });
}

type ScreeningFeatures = {
  modelId: string;
  inputs: { teks: number[]; visual_mean: number[]; teks_available: boolean; visual_mean_available: boolean };
};
type WorkerReply = { report?: object; features?: ScreeningFeatures; error?: string };
let worker: { child: ChildProcessWithoutNullStreams; pending: Map<number, (reply: WorkerReply) => void> } | null = null;
let nextMessageId = 0;

function askWorker(message: Record<string, unknown>, timeoutMs = 30 * 60 * 1000): Promise<WorkerReply> {
  if (!worker) {
    const dir = path.resolve(process.cwd(), env.screeningDir ?? "");
    const models = path.resolve(process.cwd(), env.screeningModelDir ?? "");
    const child = spawn(
      path.join(dir, ".venv/bin/python"),
      ["screening_worker.py", "--model-dir", models],
      { cwd: dir }
    );
    const pending = new Map<number, (reply: WorkerReply) => void>();
    const current = { child, pending };
    createInterface({ input: child.stdout }).on("line", (line) => {
      let reply: WorkerReply & { id?: number };
      try {
        reply = JSON.parse(line) as WorkerReply & { id?: number };
      } catch {
        console.error("screening worker wrote a non-JSON line", line.length);
        return;
      }
      if (reply.id === undefined) return;
      pending.get(reply.id)?.(reply);
      pending.delete(reply.id);
    });
    child.stderr.on("data", (data: Buffer) => console.error(data.toString().slice(0, 500)));
    const fail = (reason: string) => {
      if (worker === current) worker = null;
      pending.forEach((resolve) => resolve({ error: reason }));
      pending.clear();
    };
    child.on("error", (error) => fail(error.message));
    child.stdin.on("error", (error) => fail(error.message));
    child.on("exit", (code) => fail(`screening worker exited (${code})`));
    worker = current;
  }
  const { child, pending } = worker;
  const id = nextMessageId++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => child.kill(), timeoutMs);
    pending.set(id, (reply) => {
      clearTimeout(timer);
      resolve(reply);
    });
    child.stdin.write(`${JSON.stringify({ id, ...message })}\n`);
  });
}

type ScreeningResult = { model: string; prediction: string; probabilities?: Record<string, number> };

function requirePhq9(session: VideoSession) {
  if (session.consentPolicyVersion === videoConsentPolicy && !session.phq9) {
    throw new HttpError(409, "PHQ9_REQUIRED", "Selesaikan PHQ-9 sebelum analisis hasil.");
  }
}

export async function prepareScreening(userId: string, sessionId: string) {
  if (!env.screeningDir) throw new HttpError(404, "SCREENING_DISABLED", "Screening is disabled");
  const session = await findMyRecordedSession(userId, sessionId);
  if (!session.storageKey) throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  requirePhq9(session);
  if (session.screeningReport && (env.screeningSimulation || isSimulatedScreening(session.screeningReport) || session.depressionStatus !== null)) {
    return { screening: session.screeningReport };
  }
  const video = path.join(path.resolve(process.cwd(), env.mediaStoragePath), session.storageKey);
  const { features, error } = await askWorker({ session: session.id, path: video, prepare: true });
  if (!features) {
    console.error("screening preparation failed", error?.slice(0, 500) ?? "missing features");
    throw new HttpError(502, "SCREENING_FAILED", "Screening model failed");
  }
  return { features };
}

export async function runScreening(userId: string, sessionId: string, browserResult?: BrowserScreeningResult) {
  if (!env.screeningDir) {
    throw new HttpError(404, "SCREENING_DISABLED", "Screening is disabled");
  }
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recorded" } });
  if (!session?.storageKey) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }
  requirePhq9(session);
  if (session.screeningReport && (env.screeningSimulation || isSimulatedScreening(session.screeningReport) || session.depressionStatus !== null)) {
    return session.screeningReport;
  }

  const video = path.join(path.resolve(process.cwd(), env.mediaStoragePath), session.storageKey);
  const { report, error } = await askWorker({ session: session.id, path: video, final: true });
  await rm(partialMediaPath(userId, session.id), { force: true });
  const status = (report as { results?: ScreeningResult[] } | undefined)?.results?.[0]?.prediction as DepressionStatus | undefined;
  if (!report || !status || !depressionStatuses.includes(status)) {
    console.error("screening failed", error?.slice(0, 500) ?? "unknown model class");
    throw new HttpError(502, "SCREENING_FAILED", "Screening model failed");
  }
  if (browserResult) {
    const trusted = report as { modelId?: string; results: ScreeningResult[] };
    const labels = ["tidak_krisis", "krisis", "percobaan_bunuh_diri"];
    if (
      browserResult.modelId !== trusted.modelId ||
      labels.some((label, index) => {
        const expected = trusted.results[0].probabilities?.[label];
        return expected === undefined || !Number.isFinite(expected) || Math.abs(expected - browserResult.probabilities[index]) > 0.00001;
      })
    ) {
      throw new HttpError(409, "SCREENING_RESULT_MISMATCH", "Model browser berbeda dari server. Muat ulang halaman dan coba lagi.");
    }
  }

  const finalReport = env.screeningSimulation ? simulateScreening(report, session.phq9, status) : report;
  await sequelize.transaction(async (transaction) => {
    await session.update(
      { screeningReport: finalReport, ...(env.screeningSimulation ? {} : { depressionStatus: status }) },
      { transaction }
    );
    if (!env.screeningSimulation) {
      await enqueueScreeningWhatsapp(session, status, transaction, true);
    }
  });
  await writeAudit({ actorUserId: userId, action: "video.screening.run", targetType: "video_session", targetId: session.id });
  return finalReport;
}

async function findMyRecordedSession(userId: string, sessionId: string) {
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recorded" } });
  if (!session) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }
  return session;
}

export async function listStatusChangesForSessions(videoSessionIds: Array<string | number>) {
  if (videoSessionIds.length === 0) return [];
  const changes = await DepressionStatusChange.findAll({
    where: { videoSessionId: { [Op.in]: videoSessionIds.map(Number) } },
    include: [{ model: User, as: "professional", attributes: ["fullName", "role"] }],
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"]
    ]
  });
  return changes.map((change) => {
    const professional = (change as DepressionStatusChange & { professional?: User }).professional;
    return {
      id: change.id,
      videoSessionId: change.videoSessionId,
      from: change.fromStatus,
      to: change.toStatus,
      note: change.note,
      changedAt: change.createdAt,
      changedBy: professional ? { fullName: professional.fullName, role: professional.role } : null
    };
  });
}

export async function listDepressionStatusChanges(patientId: string) {
  const sessions = await VideoSession.findAll({
    where: { userId: patientId, status: "recorded", screeningReport: { [Op.ne]: null } },
    attributes: ["id"]
  });
  return listStatusChangesForSessions(sessions.map((session) => session.id));
}

// Pemanggil wajib memastikan hak akses ke patientId (pasien sendiri atau profesional yang ditugaskan).
export async function getVideoSessionForPatient(patientId: string, sessionId: string) {
  const s = await findMyRecordedSession(patientId, sessionId);
  return {
    id: s.id,
    mimeType: s.mimeType,
    durationMs: s.durationMs,
    transcript: s.transcript,
    transcriptEngine: s.transcriptEngine,
    questionSetVersion: s.questionSetVersion,
    questionTimeline: s.questionTimeline,
    expressionSummary: s.expressionSummary,
    screeningReport: s.screeningReport,
    depressionStatus: s.depressionStatus ?? null,
    phq9: s.phq9 ?? null,
    recordedAt: s.recordedAt,
    hasMedia: s.storageKey !== null,
    statusChanges: await listStatusChangesForSessions([s.id])
  };
}

export function getMyVideoSession(userId: string, sessionId: string) {
  return getVideoSessionForPatient(userId, sessionId);
}

// Ringkasan untuk daftar di halaman pasien; laporan lengkap lewat getVideoSessionForPatient.
export async function listVideoReportsForPatient(patientId: string) {
  const sessions = await VideoSession.findAll({
    where: { userId: patientId, status: "recorded", screeningReport: { [Op.ne]: null } },
    attributes: ["id", "recordedAt", "screeningReport", "depressionStatus"],
    order: [["recordedAt", "DESC"]]
  });
  return sessions.map((session) => {
    const { results = [], disclaimer = null, simulation } = session.screeningReport as { results?: ScreeningResult[]; disclaimer?: string; simulation?: unknown };
    return {
      id: session.id,
      recordedAt: session.recordedAt,
      results: results.map(({ model, prediction, probabilities }) => ({ model, prediction, probabilities })),
      disclaimer,
      depressionStatus: session.depressionStatus ?? null,
      ...(simulation ? { simulation } : {})
    };
  });
}

export async function getMyVideoMediaPath(userId: string, sessionId: string) {
  const session = await findMyRecordedSession(userId, sessionId);
  await writeAudit({ actorUserId: userId, action: "video.media.viewed", targetType: "video_session", targetId: session.id });
  return videoMediaFile(session);
}

export function videoMediaFile(session: VideoSession) {
  if (!session.storageKey) throw new HttpError(404, "VIDEO_MEDIA_NOT_FOUND", "Video media not found");
  return { file: path.join(path.resolve(process.cwd(), env.mediaStoragePath), session.storageKey), mimeType: session.mimeType ?? "video/webm" };
}
