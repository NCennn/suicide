// Speech-to-text realtime lewat Web Speech API. Diutamakan on-device (processLocally, Chrome 139+);
// bila tidak tersedia, browser memakai layanan cloud-nya (Chrome/Edge: server Google) — diungkapkan di persetujuan.

export type TranscriptEngine = "on-device" | "cloud";

type ResultList = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
type Recognition = EventTarget & {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: { resultIndex: number; results: ResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionClass = {
  new (): Recognition;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
  install?: (options: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
};

const LANG = "id-ID";
// Gangguan sementara (mis. "network" pada layanan cloud) dicoba ulang; berhenti bila gagal beruntun sebanyak ini.
const MAX_CONSECUTIVE_FAILURES = 3;
const PERMANENT_ERRORS = ["not-allowed", "service-not-allowed", "language-not-supported"];

function recognitionClass() {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Gabungkan hasil baru: hasil final ditambahkan ke transkrip, sisanya teks sementara (interim). */
export function applyResults(finalText: string, results: ResultList, from: number) {
  let interim = "";
  for (let i = from; i < results.length; i++) {
    const text = results[i][0].transcript.trim();
    if (!text) continue;
    if (results[i].isFinal) finalText = finalText ? `${finalText} ${text}` : text;
    else interim = interim ? `${interim} ${text}` : text;
  }
  return { finalText, interim };
}

/** Panggil langsung dari klik pengguna: unduhan model on-device butuh aktivasi pengguna. null = tidak didukung. */
export async function chooseEngine(): Promise<TranscriptEngine | null> {
  const Recognition = recognitionClass();
  if (!Recognition) return null;
  const options = { langs: [LANG], processLocally: true };
  try {
    const status = await Recognition.available?.(options);
    if (status === "available") return "on-device";
    if ((status === "downloadable" || status === "downloading") && (await Recognition.install?.(options))) return "on-device";
  } catch {
    // API on-device belum ada di browser ini.
  }
  return "cloud";
}

export type Transcriber = { stop(): Promise<string> };

/** Mulai transkripsi berkelanjutan; onError hanya untuk kegagalan permanen (rekaman tetap jalan). */
export function startTranscriber(
  engine: TranscriptEngine,
  onUpdate: (finalText: string, interim: string) => void,
  onError: (message: string) => void
): Transcriber {
  const Recognition = recognitionClass() as RecognitionClass;
  const recognition = new Recognition();
  recognition.lang = LANG;
  recognition.continuous = true;
  recognition.interimResults = true;
  if (engine === "on-device") recognition.processLocally = true;

  let finalText = "";
  let active = true;
  let failures = 0;
  recognition.onresult = (event) => {
    failures = 0;
    const next = applyResults(finalText, event.results, event.resultIndex);
    finalText = next.finalText;
    onUpdate(finalText, next.interim);
  };
  recognition.onerror = (event) => {
    if (event.error === "no-speech" || event.error === "aborted") return;
    // Bukan permanen: biarkan onend memulai ulang.
    if (!PERMANENT_ERRORS.includes(event.error) && ++failures <= MAX_CONSECUTIVE_FAILURES) return;
    active = false;
    onError(
      event.error === "not-allowed" || event.error === "service-not-allowed"
        ? `Izin pengenalan suara ditolak (kode: ${event.error}). Video tetap direkam; transkrip dibuat oleh model saat laporan disusun.`
        : `Transkrip langsung berhenti (kode: ${event.error}). Video tetap direkam; transkrip dibuat oleh model saat laporan disusun.`
    );
  };
  // Browser menghentikan pengenalan setelah jeda hening; lanjutkan selama masih merekam.
  recognition.onend = () => {
    if (active) recognition.start();
  };
  recognition.start();

  return {
    // Tunggu event "end" agar hasil final terakhir ikut tersimpan (maks. 3 detik).
    stop() {
      active = false;
      return new Promise((resolve) => {
        const done = () => resolve(finalText);
        recognition.onend = done;
        setTimeout(done, 3000);
        recognition.stop();
      });
    }
  };
}
