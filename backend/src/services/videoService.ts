import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Transform, type Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createInterface } from "node:readline";
import { Op } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { env } from "../config/env.js";
import { Consent, ConsultationFlow, VideoSession, sequelize, type ConsultationTrack } from "../models/index.js";
import { writeAudit } from "./auditService.js";
import { assignLecturerForFlow, createFlow, listFlowsBySource, presentConsultation } from "./consultationFlowService.js";
import type { RecordedVideoInput } from "../validators/videoValidators.js";

// v0.2: persetujuan mencakup transkrip suara (on-device, atau layanan cloud browser bila tidak tersedia).
// v0.3: rekaman dapat diputar oleh profesional yang ditugaskan kepada pasien.
const videoConsentPolicy = "kalbu-video-consent-v0.3";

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
    where: { userId, type: "video", status: "granted" },
    order: [["decidedAt", "DESC"]]
  });
  if (!consent) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Video consent is required");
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
  const root = path.resolve(process.cwd(), env.mediaStoragePath);
  const target = path.join(root, storageKey);
  const temporary = `${target}.uploading`;
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
  const stored = { bytes: 0 };
  try {
    await pipeline(request, uploadLimiter(stored), createWriteStream(temporary, { flags: "wx", mode: 0o600 }));
    const byteSize = stored.bytes;
    if (byteSize === 0) throw new HttpError(400, "INVALID_VIDEO_MEDIA", "A non-empty video file is required");
    await rename(temporary, target);
    await session.update({ mimeType, byteSize, storageKey });
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }

  await writeAudit({ actorUserId: userId, action: "video.media.stored", targetType: "video_session", targetId: session.id });
  return session;
}

// Menolak unggahan bila total ukuran (termasuk yang sudah tersimpan di counter) melewati batas.
function uploadLimiter(counter: { bytes: number }) {
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      counter.bytes += chunk.length;
      if (counter.bytes > env.mediaMaxUploadBytes) {
        callback(new HttpError(413, "VIDEO_TOO_LARGE", "Video exceeds the upload limit"));
        return;
      }
      callback(null, chunk);
    }
  });
}

function partialMediaPath(userId: string, sessionId: string) {
  // Id dari MySQL (bigint) tiba sebagai angka walau bertipe string; path.join menolak angka.
  return path.join(path.resolve(process.cwd(), env.mediaStoragePath), `${userId}`, `${sessionId}.partial`);
}

const advancing = new Set<string>();

// Potongan rekaman (MediaRecorder timeslice) disambung selama merekam agar worker bisa mentranskripsi lebih dulu.
// Video final tetap diunggah utuh lewat storeVideoMedia; berkas .partial hanya dibaca worker.
export async function storeVideoChunk(userId: string, sessionId: string, mimeType: string, request: Readable, contentLength?: number) {
  if (!env.screeningDatasetDir) {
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
    // Potongan yang tertulis setengah merusak urutan; klien berhenti mengirim setelah gagal.
    await rm(partial, { force: true });
    throw error;
  }
  // Worker membaca seluruh berkas tiap giliran, jadi satu permintaan antre per sesi sudah cukup.
  if (!advancing.has(session.id)) {
    advancing.add(session.id);
    void askWorker({ session: session.id, path: partial })
      .then((reply) => reply.error && console.error("screening chunk failed", reply.error))
      .finally(() => advancing.delete(session.id));
  }
}

export function listMyVideoSessions(userId: string) {
  return VideoSession.findAll({
    where: { userId },
    attributes: ["id", "status", "mimeType", "durationMs", "byteSize", "startedAt", "recordedAt", "screeningReport"],
    order: [["createdAt", "DESC"]]
  });
}

// large-v3-turbo ~2x lebih cepat di CPU; pada 4 video dataset prediksinya sama dengan large-v3 (transkrip latih).
// Ganti ke "large-v3" bila butuh transkrip yang identik dengan pipeline Kaggle.
const WHISPER_MODEL = "large-v3-turbo";

type WorkerReply = { report?: object; error?: string };
let worker: { child: ChildProcessWithoutNullStreams; pending: Map<number, (reply: WorkerReply) => void> } | null = null;
let nextMessageId = 0;

// Worker Python tetap hidup: Whisper + e5 dimuat sekali dan rekaman ditranskripsi per potongan selama merekam,
// sehingga setelah rekaman selesai hanya ujungnya yang tersisa (uji CPU: 11–23 detik, bukan ~2,3 menit untuk video 4 menit).
// shortcut: satu worker berurutan untuk semua sesi, ganti ke antrean job bila dipakai lebih dari uji coba lokal.
// Batas sama dengan predict.py lama: video panjang tanpa potongan (coba ulang) butuh transkripsi penuh di CPU.
function askWorker(message: Record<string, unknown>, timeoutMs = 30 * 60 * 1000): Promise<WorkerReply> {
  if (!worker) {
    const datasetDir = path.resolve(process.cwd(), env.screeningDatasetDir ?? "");
    const child = spawn(
      path.join(datasetDir, "scripts/.venv311/bin/python"),
      ["scripts/screening_worker.py", "--model", "models/kalbu_binary.joblib", "--model", "models/kalbu_multiclass.joblib", "--whisper-model", WHISPER_MODEL],
      { cwd: datasetDir }
    );
    const pending = new Map<number, (reply: WorkerReply) => void>();
    const current = { child, pending };
    createInterface({ input: child.stdout }).on("line", (line) => {
      let reply: WorkerReply & { id?: number };
      try {
        reply = JSON.parse(line) as WorkerReply & { id?: number };
      } catch {
        // Exception di sini mematikan seluruh backend. Isi baris tidak dicatat: bisa memuat transkrip.
        console.error("screening worker wrote a non-JSON line", line.length);
        return;
      }
      if (reply.id === undefined) return;
      pending.get(reply.id)?.(reply);
      pending.delete(reply.id);
    });
    // stderr hanya peringatan/log Python; isi transkrip hanya lewat stdout.
    child.stderr.on("data", (data: Buffer) => console.error(data.toString().slice(0, 500)));
    const fail = (reason: string) => {
      if (worker === current) worker = null;
      pending.forEach((resolve) => resolve({ error: reason }));
      pending.clear();
    };
    child.on("error", (error) => fail(error.message));
    // EPIPE saat worker sudah mati: tanpa handler, error stream ini juga mematikan backend.
    child.stdin.on("error", (error) => fail(error.message));
    child.on("exit", (code) => fail(`screening worker exited (${code})`));
    worker = current;
  }
  const { child, pending } = worker;
  const id = nextMessageId++;
  return new Promise((resolve) => {
    // Worker macet: hentikan; handler exit membalas semua permintaan yang menunggu dengan error.
    const timer = setTimeout(() => child.kill(), timeoutMs);
    pending.set(id, (reply) => {
      clearTimeout(timer);
      resolve(reply);
    });
    child.stdin.write(`${JSON.stringify({ id, ...message })}\n`);
  });
}

// Kelas model video -> jalur konsultasi, mengikuti pemetaan DASS-21.
// wajib_penanganan sengaja tidak membuat alur maupun penugasan (keputusan produk 2026-10-20).
const videoTracks: Record<string, { label: string; track: ConsultationTrack }> = {
  tidak_depresi: { label: "Tidak depresi", track: "lecturer_only" },
  ringan: { label: "Depresi ringan", track: "lecturer_only" },
  sedang_berat: { label: "Depresi sedang - berat", track: "lecturer_then_psychologist" }
};

type ScreeningResult = { model: string; prediction: string; probabilities?: Record<string, number> };

// Hasil utama sama dengan yang ditampilkan ke pasien (VideoResultView): demo/hierarki, lalu multiclass, lalu yang pertama.
export function predictVideoClass(report: object | null) {
  const results = (report as { results?: ScreeningResult[] } | null)?.results ?? [];
  const main = results.find((r) => r.model.startsWith("demo/")) ?? results.find((r) => r.model.startsWith("multiclass")) ?? results[0];
  return main && Object.hasOwn(videoTracks, main.prediction) ? videoTracks[main.prediction] : null;
}

// Laporan juga menyimpan transkrip Whisper (lebih andal daripada transkrip browser).
export async function runScreening(userId: string, sessionId: string) {
  if (!env.screeningDatasetDir) {
    throw new HttpError(404, "SCREENING_DISABLED", "Screening is disabled");
  }
  const session = await VideoSession.findOne({ where: { id: sessionId, userId } });
  if (!session?.storageKey) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }

  const video = path.join(path.resolve(process.cwd(), env.mediaStoragePath), session.storageKey);
  // Tanpa potongan sebelumnya (mis. coba ulang) worker mentranskripsi video utuh: hasil sama, hanya lebih lama.
  const { report, error } = await askWorker({ session: session.id, path: video, final: true });
  await rm(partialMediaPath(userId, session.id), { force: true });
  if (!report) {
    console.error("screening failed", error?.slice(0, 500));
    throw new HttpError(502, "SCREENING_FAILED", "Screening model failed");
  }

  // Alur konsultasi dibuat dalam transaksi yang sama dengan laporan; coba ulang tidak membuat alur kedua.
  const prediction = predictVideoClass(report);
  const flow = await sequelize.transaction(async (transaction) => {
    await session.update({ screeningReport: report }, { transaction });
    if (!prediction || (await ConsultationFlow.count({ where: { videoSessionId: session.id }, transaction })) > 0) return null;
    return createFlow({ videoSessionId: Number(session.id) }, Number(userId), prediction.track, transaction);
  });
  await writeAudit({ actorUserId: userId, action: "video.screening.run", targetType: "video_session", targetId: session.id });

  // Setelah laporan tersimpan: penugasan otomatis ke dosen. Kegagalan tidak membatalkan laporan.
  if (flow && prediction) {
    try {
      await assignLecturerForFlow(flow, prediction.label);
    } catch {
      console.error("Auto-assignment failed");
    }
  }
  return report;
}

async function findMyRecordedSession(userId: string, sessionId: string) {
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recorded" } });
  if (!session) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }
  return session;
}

// Pemanggil wajib memastikan hak akses ke patientId (pasien sendiri atau profesional yang ditugaskan).
export async function getVideoSessionForPatient(patientId: string, sessionId: string) {
  const s = await findMyRecordedSession(patientId, sessionId);
  const flow = await ConsultationFlow.findOne({ where: { videoSessionId: s.id } });
  // Daftar putih: storageKey (path di server) tidak pernah dikirim ke klien.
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
    recordedAt: s.recordedAt,
    hasMedia: s.storageKey !== null,
    consultation: flow ? presentConsultation(flow) : null
  };
}

export function getMyVideoSession(userId: string, sessionId: string) {
  return getVideoSessionForPatient(userId, sessionId);
}

// Ringkasan untuk daftar di halaman pasien; laporan lengkap lewat getVideoSessionForPatient.
// Pemanggil wajib memastikan hak akses ke patientId (profesional yang ditugaskan).
export async function listVideoReportsForPatient(patientId: string) {
  const sessions = await VideoSession.findAll({
    where: { userId: patientId, status: "recorded", screeningReport: { [Op.ne]: null } },
    attributes: ["id", "recordedAt", "screeningReport"],
    order: [["recordedAt", "DESC"]]
  });
  const flows = await listFlowsBySource("videoSessionId", sessions.map((session) => session.id));
  return sessions.map((session) => {
    const { results = [], disclaimer = null } = session.screeningReport as { results?: ScreeningResult[]; disclaimer?: string };
    const flow = flows.get(String(session.id));
    return {
      id: session.id,
      recordedAt: session.recordedAt,
      results: results.map(({ model, prediction, probabilities }) => ({ model, prediction, probabilities })),
      disclaimer,
      consultation: flow ? presentConsultation(flow) : null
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
