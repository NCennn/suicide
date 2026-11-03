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
import { Consent, ConsultationFlow, PatientProfile, VideoSession, depressionStatuses, sequelize, type DepressionStatus } from "../models/index.js";
import { writeAudit } from "./auditService.js";
import { createFlow, currentProfessional, listFlowsBySource, listStatusChanges, presentConsultation, requireNoActiveConsultation } from "./consultationFlowService.js";
import { uploadLimiter, writePrivateMedia } from "./mediaStorage.js";
import type { RecordedVideoInput } from "../validators/videoValidators.js";

// v0.2: persetujuan mencakup transkrip suara (on-device, atau layanan cloud browser bila tidak tersedia).
// v0.3: rekaman dapat diputar oleh profesional yang ditugaskan kepada pasien.
// v0.4: rekaman = tahap 1 tes terpadu; status hasil tes dikirim ke WhatsApp orang tua/wali dan pimpinan kampus.
// v0.5: yang dikirim adalah laporan hasil tes yang sama dengan di aplikasi, tanpa indikator video, rekaman, dan transkrip.
// v0.6: setelah status diperbarui profesional, yang dikirim adalah laporan peninjauan berisi status baru dan alasan perubahan
// (tanpa skor DASS-21, indikator video, rekaman, dan transkrip).
// v0.7: admin juga dapat membaca semua data pasien, termasuk laporan, rekaman, dan transkrip (hanya baca; Docs/06 keputusan W).
// v0.8: tanpa DASS-21; hasil tes (kelas risiko) ditetapkan model dari rekaman video dan dikirim ke orang tua/pimpinan kampus.
const videoConsentPolicy = "kalbu-video-consent-v0.8";
// Consent yang mencakup laporan hasil tes lengkap ke orang tua/pimpinan; tambahkan versi berikutnya selama tetap mencakupnya.
export const fullReportConsentPolicies = ["kalbu-video-consent-v0.5", "kalbu-video-consent-v0.6", "kalbu-video-consent-v0.7", "kalbu-video-consent-v0.8"];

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

// Rekaman video adalah awal tes terpadu, jadi semua prasyarat tes diperiksa di sini, sebelum pasien mulai merekam.
export async function startVideoSession(userId: string) {
  const consent = await Consent.findOne({
    where: { userId, type: "video", status: "granted", policyVersion: videoConsentPolicy },
    order: [["decidedAt", "DESC"]]
  });
  if (!consent) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Video consent is required");
  }
  // Hasil tes dikirim ke WhatsApp orang tua dan pimpinan kampus (dekan/kaprodi dicocokkan dari fakultas/prodi).
  const profile = await PatientProfile.findOne({ where: { userId }, attributes: ["parentWhatsapp", "faculty", "studyProgram"] });
  if (!profile?.parentWhatsapp) {
    throw new HttpError(409, "PARENT_WHATSAPP_REQUIRED", "Parent WhatsApp number is required before the test");
  }
  if (!profile.faculty || !profile.studyProgram) {
    throw new HttpError(409, "STUDY_PROGRAM_REQUIRED", "Faculty and study program are required before the test");
  }
  await requireNoActiveConsultation(userId);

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
  // Id dari MySQL (bigint) tiba sebagai angka walau bertipe string; path.join menolak angka.
  return path.join(path.resolve(process.cwd(), env.mediaStoragePath), `${userId}`, `${sessionId}.partial`);
}

const advancing = new Set<string>();

// Potongan rekaman (MediaRecorder timeslice) disambung selama merekam agar worker bisa mentranskripsi lebih dulu.
// Video final tetap diunggah utuh lewat storeVideoMedia; berkas .partial hanya dibaca worker.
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

type WorkerReply = { report?: object; error?: string };
let worker: { child: ChildProcessWithoutNullStreams; pending: Map<number, (reply: WorkerReply) => void> } | null = null;
let nextMessageId = 0;

// Worker Python tetap hidup: Whisper + SVM dimuat sekali dan rekaman ditranskripsi per potongan selama merekam,
// sehingga setelah rekaman selesai hanya ujungnya yang tersisa (uji CPU: 11–23 detik, bukan ~2,3 menit untuk video 4 menit).
// shortcut: satu worker berurutan untuk semua sesi, ganti ke antrean job bila dipakai lebih dari uji coba lokal.
// Batas sama dengan predict.py lama: video panjang tanpa potongan (coba ulang) butuh transkripsi penuh di CPU.
function askWorker(message: Record<string, unknown>, timeoutMs = 30 * 60 * 1000): Promise<WorkerReply> {
  if (!worker) {
    const dir = path.resolve(process.cwd(), env.screeningDir ?? "");
    const models = path.resolve(process.cwd(), env.screeningModelDir ?? "");
    const child = spawn(
      path.join(dir, ".venv/bin/python"),
      [
        "screening_worker.py",
        "--svm", path.join(models, "haf/multimodal_svm_model.pkl"),
        "--onnx", path.join(models, "onnx/resnet50_visual_extractor.onnx")
      ],
      { cwd: dir }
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

type ScreeningResult = { model: string; prediction: string; probabilities?: Record<string, number> };

// Laporan juga menyimpan transkrip Whisper (lebih andal daripada transkrip browser).
// Kelas model = status awal alur konsultasi, disimpan dalam satu transaksi dengan laporannya.
export async function runScreening(userId: string, sessionId: string) {
  if (!env.screeningDir) {
    throw new HttpError(404, "SCREENING_DISABLED", "Screening is disabled");
  }
  const session = await VideoSession.findOne({ where: { id: sessionId, userId, status: "recorded" } });
  if (!session?.storageKey) {
    throw new HttpError(404, "VIDEO_SESSION_NOT_FOUND", "Video session not found");
  }
  // Coba ulang setelah respons hilang: tes sudah punya hasil dan alur, jangan diproses ulang.
  if (session.screeningReport && (await ConsultationFlow.count({ where: { videoSessionId: session.id } })) > 0) {
    return session.screeningReport;
  }

  const video = path.join(path.resolve(process.cwd(), env.mediaStoragePath), session.storageKey);
  // Tanpa potongan sebelumnya (mis. coba ulang) worker mentranskripsi video utuh: hasil sama, hanya lebih lama.
  const { report, error } = await askWorker({ session: session.id, path: video, final: true });
  await rm(partialMediaPath(userId, session.id), { force: true });
  const status = (report as { results?: ScreeningResult[] } | undefined)?.results?.[0]?.prediction as DepressionStatus | undefined;
  if (!report || !status || !depressionStatuses.includes(status)) {
    console.error("screening failed", error?.slice(0, 500) ?? "unknown model class");
    throw new HttpError(502, "SCREENING_FAILED", "Screening model failed");
  }

  await sequelize.transaction(async (transaction) => {
    await session.update({ screeningReport: report }, { transaction });
    // Tes lain yang selesai lebih dulu (mis. di tab lain) sudah membuka alur konsultasi.
    // shortcut: dua skrining yang tepat bersamaan bisa lolos keduanya, kunci baris pasien (FOR UPDATE) bila itu terjadi.
    await requireNoActiveConsultation(userId, transaction);
    await createFlow(Number(session.id), Number(userId), status, transaction);
  });
  await writeAudit({ actorUserId: userId, action: "video.screening.run", targetType: "video_session", targetId: session.id });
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
    // Laporan lengkap juga menyebut profesional yang perlu dihubungi di tahap saat ini.
    consultation: flow ? { ...presentConsultation(flow), professional: await currentProfessional(flow.patientId, flow.status) } : null,
    // Perubahan status oleh profesional, terbaru dulu; laporan dibuka sebagai laporan peninjauan (Docs/06 keputusan P).
    statusChanges: flow ? await listStatusChanges([flow]) : []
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
