// Data latar fiktif untuk video dan manual (tidak direkam): tiga mahasiswa tambahan dengan tes, penugasan dosen, dan chat,
// agar daftar pasien, statistik, dan grafik perkembangan tidak kosong. Dibuat lewat API seperti pengguna sungguhan;
// tes lama dimundurkan tanggalnya lewat SQL. Jalankan pada database demo yang baru di-reset dengan backend demo menyala.
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { api, DEMO_DIR, OUT, PASSWORD } from "./lib.mjs";

const LECTURER_PHONE = "0810-2026-0101";
const profile = { university: "Universitas Kalbu Nusantara", faculty: "Fakultas Ilmu Kesehatan", studyProgram: "S1 Keperawatan" };
// Nilai per nomor butir DASS-21 kalbu-v1 (1..21); butir yang tidak disebut bernilai 0 ("Tidak pernah").
const answers = (values) => Array.from({ length: 21 }, (_, i) => values[i + 1] ?? 0);

const sql = (statements) => execFileSync("bash", ["-c", `source "${DEMO_DIR}/env.sh" && demo_mysql -N ${"kalbu_demo"}`], { input: statements, encoding: "utf8" });
const login = async (email) => (await api("/auth/login", { method: "POST", body: { email, password: PASSWORD } })).token;

async function sampleVideo() {
  const file = join(OUT, "sample.webm");
  if (!existsSync(file)) {
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=0x2b1838:s=640x360:d=3", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-shortest", "-c:v", "libvpx", "-c:a", "libopus", file]);
  }
  return new Uint8Array(await readFile(file));
}

/** Satu tes terpadu (rekaman video + DASS-21) lewat API; daysAgo memundurkan semua tanggalnya. */
async function takeTest(token, { values, transcript, expressions, durationMs, daysAgo }) {
  const media = await sampleVideo();
  await api("/videos/consent", { token, method: "POST" });
  const { session: video } = await api("/videos/sessions", { token, method: "POST" });
  await api(`/videos/sessions/${video.id}/media`, { token, method: "PUT", body: media, headers: { "content-type": "video/webm" } });
  const step = Math.floor(durationMs / 7);
  await api(`/videos/sessions/${video.id}/recorded`, {
    token,
    method: "PATCH",
    body: {
      mimeType: "video/webm",
      durationMs,
      byteSize: media.byteLength,
      transcript,
      transcriptEngine: "on-device",
      questionSetVersion: "kalbu-video-questions-v1",
      questionTimeline: Array.from({ length: 7 }, (_, index) => ({ index, shownAtMs: index * step })),
      expressionSummary: expressions
    }
  });
  await api("/questionnaires/consent", { token, method: "POST" });
  const { session } = await api("/questionnaires/sessions", { token, method: "POST", body: { videoSessionId: video.id } });
  const { questionnaire } = await api("/questionnaires/active", { token });
  const questions = [...questionnaire.questions].sort((a, b) => a.itemNumber - b.itemNumber);
  const { report } = await api(`/questionnaires/sessions/${session.id}/submit`, {
    token,
    method: "POST",
    body: { answers: questions.map((question, i) => ({ questionId: question.id, value: values[i] })) }
  });
  return { reportId: report.id, videoId: video.id, sessionId: session.id, daysAgo };
}

async function flowOf(lecturerToken, patientId, reportId) {
  const record = await api(`/care/patients/${patientId}`, { token: lecturerToken });
  return record.reports.find((report) => String(report.id) === String(reportId)).consultation.id;
}

function backdate({ reportId, videoId, sessionId, daysAgo }, flowId) {
  const shift = (table, where, columns) =>
    `UPDATE ${table} SET ${columns.map((c) => `${c} = ${c} - INTERVAL ${daysAgo} DAY`).join(", ")} WHERE ${where};`;
  sql(
    [
      shift("questionnaire_reports", `id = ${reportId}`, ["created_at", "updated_at"]),
      shift("questionnaire_sessions", `id = ${sessionId}`, ["created_at", "started_at", "submitted_at", "updated_at"]),
      shift("video_sessions", `id = ${videoId}`, ["created_at", "recorded_at", "started_at", "updated_at"]),
      shift("consultation_flows", `id = ${flowId}`, ["created_at", "updated_at", "completed_at"]),
      shift("follow_up_notes", `report_id = ${reportId}`, ["created_at", "updated_at"])
    ].join("\n")
  );
}

async function register(fullName, email, studentId, parentWhatsapp, sex) {
  const { token, user } = await api("/auth/register", { method: "POST", body: { fullName, email, studentId, parentWhatsapp, password: PASSWORD } });
  await api("/profile", { token, method: "PATCH", body: { fullName, studentId, sex, phone: null, parentWhatsapp, ...profile } });
  return { token, id: user.id };
}

const lecturer = await login("lecturer@kalbu.test");

// Bima: tiga tes dalam dua bulan (ringan -> ringan -> normal) untuk grafik Perkembangan; dua tes pertama sudah ditutup dosen.
const bima = await register("Bima Pratama", "bima@kalbu.test", "2301002", "0810-2026-0202", "male");
const bimaTests = [
  {
    values: answers({ 3: 1, 5: 1, 10: 1, 13: 1, 16: 1, 21: 1, 7: 1, 9: 1, 15: 1, 20: 1, 1: 1, 6: 1, 8: 1, 14: 1, 18: 1 }),
    transcript: "Akhir-akhir ini tugas kuliah menumpuk, jadi saya sering tidur larut dan merasa cepat lelah. Saya masih ikut kegiatan kampus, tapi kadang kurang semangat.",
    expressions: { Netral: 210, Senang: 14, Sedih: 31 },
    durationMs: 318000,
    daysAgo: 70,
    note: "Bima bercerita tentang tugas yang menumpuk menjelang ujian tengah semester. Kami menyusun jadwal belajar dan istirahat yang lebih teratur. Pemantauan berkala dilanjutkan."
  },
  {
    values: answers({ 3: 1, 5: 1, 13: 1, 16: 1, 21: 1, 7: 1, 9: 1, 20: 1, 1: 1, 6: 1, 14: 1, 18: 1 }),
    transcript: "Jadwal belajar saya sekarang lebih teratur. Tidur sudah lebih baik, walau kadang masih cemas kalau tugas mendekati tenggat.",
    expressions: { Netral: 224, Senang: 26, Sedih: 12 },
    durationMs: 296000,
    daysAgo: 42,
    note: "Pola tidur dan jadwal belajar membaik. Konsultasi periode ini ditutup; Bima disarankan mengulang tes bulan depan."
  },
  {
    values: answers({ 5: 1, 13: 1, 16: 1, 9: 1, 20: 1, 1: 1, 14: 1 }),
    transcript: "Bulan ini kuliah berjalan lancar. Saya rutin olahraga pagi dan lebih sering cerita ke teman kalau ada masalah.",
    expressions: { Netral: 198, Senang: 41 },
    durationMs: 287000,
    daysAgo: 7
  }
];
for (const [index, test] of bimaTests.entries()) {
  const taken = await takeTest(bima.token, test);
  if (index === 0) await api("/collaboration/lecturer", { token: bima.token, method: "POST", body: { phone: LECTURER_PHONE } });
  const flowId = await flowOf(lecturer, bima.id, taken.reportId);
  if (test.note) await api(`/care/consultations/${flowId}/complete`, { token: lecturer, method: "POST", body: { note: test.note } });
  backdate(taken, flowId);
}
sql(`UPDATE assignments SET created_at = created_at - INTERVAL 70 DAY, updated_at = updated_at - INTERVAL 70 DAY WHERE patient_id = ${bima.id};`);

// Raka (akun pasien bawaan seeder): hasil normal, konsultasi sudah ditutup dosen (tab "Selesai").
const raka = { token: await login("patient@kalbu.test") };
raka.id = (await api("/auth/me", { token: raka.token })).user.id;
const rakaTest = await takeTest(raka.token, {
  values: answers({ 5: 1, 13: 1, 9: 1, 1: 1, 6: 1, 14: 1 }),
  transcript: "Saya merasa baik-baik saja. Kadang cemas saat presentasi, tapi biasanya hilang setelah selesai.",
  expressions: { Netral: 240, Senang: 33 },
  durationMs: 265000,
  daysAgo: 4
});
await api("/collaboration/lecturer", { token: raka.token, method: "POST", body: { phone: LECTURER_PHONE } });
const rakaFlow = await flowOf(lecturer, raka.id, rakaTest.reportId);
await api(`/care/consultations/${rakaFlow}/complete`, {
  token: lecturer,
  method: "POST",
  body: { note: "Hasil tes dalam batas normal. Raka sudah mendapat informasi layanan konseling kampus bila suatu saat membutuhkan." }
});
backdate(rakaTest, rakaFlow);

// Salsa: hasil depresi ringan, masih didampingi dosen, sudah sempat chat.
const salsa = await register("Salsa Aulia", "salsa@kalbu.test", "2301004", "0810-2026-0204", "female");
const salsaTest = await takeTest(salsa.token, {
  values: answers({ 3: 1, 5: 1, 10: 1, 13: 1, 16: 1, 21: 1, 2: 1, 7: 1, 9: 1, 15: 1, 20: 1, 1: 2, 6: 1, 11: 1, 14: 2, 18: 1 }),
  transcript: "Beberapa minggu ini saya sulit fokus belajar dan sering memikirkan nilai. Saya ingin tahu cara mengatur waktu yang lebih baik.",
  expressions: { Netral: 205, Sedih: 27, Senang: 9 },
  durationMs: 301000,
  daysAgo: 2
});
const { conversationId } = await api("/collaboration/lecturer", { token: salsa.token, method: "POST", body: { phone: LECTURER_PHONE } });
backdate(salsaTest, await flowOf(lecturer, salsa.id, salsaTest.reportId));
const send = (token, body) => api(`/collaboration/conversations/${conversationId}/messages`, { token, method: "POST", body: { body, clientMessageId: crypto.randomUUID() } });
await send(salsa.token, "Selamat pagi, Bu Andini. Saya Salsa, sudah selesai tes. Kapan saya bisa konsultasi dengan Ibu?");
await send(lecturer, "Selamat pagi, Salsa. Terima kasih sudah menghubungi Ibu. Besok pukul 10.00 di ruang dosen bisa ya.");
await send(salsa.token, "Bisa, Bu. Terima kasih.");

// Notifikasi penugasan lama ditandai dibaca, jadi di video dosen hanya pasien baru (Nadia) yang bertanda "Baru".
await api("/collaboration/notifications/read", { token: lecturer, method: "POST" });
console.log("[DEMO] data latar dibuat: Bima (3 tes), Raka (selesai), Salsa (dalam proses).");
