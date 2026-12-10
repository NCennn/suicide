// Template laporan per kelas: percobaan dari model riset dipetakan ke percobaan_bunuh_diri oleh worker.
// DRAFT: teks ini belum ditinjau psikolog; perbarui versi setiap kali isi berubah.
export const videoReportTemplateVersion = "bunuh-diri-video-report-draft-v1";

export type ReportTemplate = {
  label: string;
  tone: "success" | "info" | "warning" | "danger";
  title: string;
  message: string;
  overview: string;
  attention: string[];
  recommendations: string[];
  urgent: boolean;
};

export const reportTemplates: Record<string, ReportTemplate> = {
  tidak_krisis: {
    label: "Tidak krisis",
    tone: "success",
    title: "Tidak terdeteksi tanda krisis",
    message: "Model tidak menemukan pola yang mengarah ke kondisi krisis pada rekaman ini. Tetap jaga kesehatan mentalmu secara berkala.",
    overview: "Hasil tes ini tidak menunjukkan tanda krisis. Hasil ini hanya gambaran dari satu rekaman dan dapat berubah seiring waktu.",
    attention: [
      "Perasaan bisa berubah; perhatikan bila muncul sedih berkepanjangan, putus asa, atau pikiran untuk menyakiti diri.",
      "Jika pikiran untuk menyakiti diri muncul kapan pun, segera hubungi 112 atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8."
    ],
    recommendations: [
      "Pertahankan pola tidur, makan, dan aktivitas fisik yang teratur.",
      "Jaga hubungan dengan teman, keluarga, atau komunitas.",
      "Ceritakan kepada pendamping AI atau psikologmu bila ada yang mengganggu."
    ],
    urgent: false
  },
  krisis: {
    label: "Krisis",
    tone: "danger",
    title: "Terdeteksi tanda krisis",
    message: "Pola pada rekaman ini mirip dengan kelompok yang sedang mengalami krisis. Segera bicarakan dengan tenaga profesional.",
    overview:
      "Pola pada rekaman ini paling mirip dengan kelompok peserta yang sedang mengalami krisis. Hasil model bisa keliru, tetapi lebih aman bila kondisimu segera ditinjau oleh psikolog tim.",
    attention: [
      "Jika kamu memiliki pikiran untuk menyakiti diri atau mengakhiri hidup, segera hubungi layanan darurat 112 atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8.",
      "Hindari menyendiri dalam waktu lama; tetap terhubung dengan orang yang kamu percaya."
    ],
    recommendations: [
      "Psikolog tim akan menghubungimu hari ini. Kamu juga bisa membuka chat psikolog kapan saja.",
      "Minta orang terdekat menemanimu saat mencari bantuan.",
      "Bila kamu sedang dirawat, beri tahu perawat jaga. Bila di rumah, hubungi 119 ekstensi 8 (Healing119) atau 112."
    ],
    urgent: true
  },
  percobaan_bunuh_diri: {
    label: "Percobaan bunuh diri",
    tone: "danger",
    title: "Perlu penanganan segera",
    message: "Pola pada rekaman ini mirip dengan kelompok yang berisiko melakukan percobaan bunuh diri. Segera hubungi tenaga profesional.",
    overview:
      "Pola pada rekaman ini paling mirip dengan kelompok peserta dengan riwayat atau risiko percobaan bunuh diri. Hasil model bisa keliru, tetapi kondisimu perlu segera ditinjau langsung oleh psikolog atau psikiater.",
    attention: [
      "Jika kamu memiliki pikiran untuk menyakiti diri atau mengakhiri hidup, segera hubungi layanan darurat 112 atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8.",
      "Jauhkan benda yang dapat digunakan untuk menyakiti diri dan jangan sendirian; minta orang terdekat menemanimu sekarang."
    ],
    recommendations: [
      "Psikolog dan orang tuamu sudah diberi tahu dan akan segera menghubungimu.",
      "Datangi IGD rumah sakit atau fasilitas kesehatan terdekat bila kamu merasa tidak aman.",
      "Bila kamu sedang dirawat, beri tahu perawat jaga. Bila di rumah, hubungi 119 ekstensi 8 (Healing119) atau 112."
    ],
    urgent: true
  }
};

export const wellbeingTips = [
  { title: "Napas 4-2-6 & Tenangkan Diri", items: ["Tarik napas 4 detik, tahan 2 detik, embuskan 6 detik", "Tulis perasaanmu di jurnal pribadi", "Istirahat cukup di sela jadwal pengobatan"] },
  { title: "Tidur saat Pengobatan", items: ["Tidur dan bangun di jam yang teratur", "Kurangi layar ponsel sebelum tidur", "Beri tahu perawat atau dokter jika nyeri/mual mengganggu tidur"] },
  { title: "Dukungan & Rencana Keselamatan", items: ["Bicara dengan orang tua atau keluarga tentang perasaanmu", "Hubungi psikolog tim kapan saja lewat chat", "Simpan dan buka rencana keselamatan pribadimu saat merasa berat"] }
];

// Worker mengirim satu hasil; backend memakai results[0] sebagai status awal alur konsultasi.
export function mainResult<T extends { model: string }>(results: T[]): T | undefined {
  return results[0];
}

export function reportTemplate(prediction: string | undefined): ReportTemplate | null {
  return (prediction && reportTemplates[prediction]) || null;
}

// DRAFT kata kunci bernuansa depresi (bukan dari model; belum divalidasi psikolog). Dicocokkan per kata utuh.
export const depressionKeywords = [
  "sedih", "kesedihan", "tertekan", "depresi", "stres", "stress", "lelah", "kelelahan", "capek", "putus asa", "hampa",
  "kesepian", "sendirian", "menangis", "nangis", "kecewa", "gagal", "kegagalan", "kehilangan", "berat", "beban", "terbebani",
  "cemas", "khawatir", "takut", "menyerah", "hancur", "terpuruk", "frustrasi", "frustasi", "malas", "minder", "tidak berguna",
  "tidak berharga", "susah tidur", "sulit tidur", "insomnia", "marah", "benci"
];
// Selalu memunculkan kontak darurat, apa pun prediksi modelnya.
export const crisisKeywords = ["bunuh diri", "menyakiti diri", "melukai diri", "mengakhiri hidup", "ingin mati", "pengen mati"];

export type KeywordHit = { keyword: string; count: number; crisis: boolean };

export function detectKeywords(text: string): KeywordHit[] {
  const normalized = text.toLowerCase();
  // Akhiran umum (sedihnya, bebanku, capeklah) ikut dihitung; awalan tidak (pemberat ≠ berat).
  const count = (keyword: string) =>
    normalized.match(new RegExp(`(?<![\\p{L}])${keyword.replace(/ /g, "\\s+")}(?:nya|ku|mu|lah|kah)?(?![\\p{L}])`, "gu"))?.length ?? 0;
  return [...crisisKeywords.map((k) => ({ keyword: k, count: count(k), crisis: true })), ...depressionKeywords.map((k) => ({ keyword: k, count: count(k), crisis: false }))]
    .filter((hit) => hit.count > 0)
    .sort((a, b) => Number(b.crisis) - Number(a.crisis) || b.count - a.count);
}
