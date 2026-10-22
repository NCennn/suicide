// Template laporan video per kelas model multiclass (label dari kalbu-dataset/models/kalbu_multiclass.joblib).
// DRAFT: teks ini belum ditinjau psikolog; perbarui versi setiap kali isi berubah.
export const videoReportTemplateVersion = "kalbu-video-report-draft-v0";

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

const resembles = (group: string) =>
  `Pola ucapan pada rekaman ini paling mirip dengan kelompok peserta yang dinilai tenaga profesional ${group}.`;

export const reportTemplates: Record<string, ReportTemplate> = {
  tidak_depresi: {
    label: "Tidak depresi",
    tone: "success",
    title: "Tidak terdeteksi tanda depresi",
    message: "Model tidak menemukan pola yang mengarah ke gejala depresi pada rekaman ini. Tetap jaga kesehatan mentalmu secara berkala.",
    overview: `${resembles("tidak mengalami depresi")} Hasil ini hanya gambaran dari satu rekaman dan dapat berubah seiring waktu.`,
    attention: [
      "Perasaan bisa berubah; perhatikan bila muncul sedih berkepanjangan, sulit tidur, atau kehilangan minat.",
      "Tekanan akademik yang menumpuk tetap perlu dikelola meski hasil saat ini baik."
    ],
    recommendations: [
      "Pertahankan pola tidur, makan, dan aktivitas fisik yang teratur.",
      "Jaga hubungan dengan teman, keluarga, atau komunitas.",
      "Lakukan pengecekan berkala, misalnya dengan mengisi kuesioner DASS-21."
    ],
    urgent: false
  },
  ringan: {
    label: "Depresi ringan",
    tone: "info",
    title: "Terdeteksi tanda depresi ringan",
    message: "Ada beberapa pola yang mirip dengan gejala depresi ringan. Ini sinyal untuk lebih memperhatikan dirimu, bukan diagnosis.",
    overview: `${resembles("mengalami gejala depresi ringan")} Gejala ringan sering membaik dengan perawatan diri dan dukungan sosial.`,
    attention: [
      "Perhatikan bila rasa sedih, lelah, atau kehilangan minat berlangsung lebih dari dua minggu.",
      "Perhatikan perubahan pola tidur, nafsu makan, atau konsentrasi belajar."
    ],
    recommendations: [
      "Ceritakan perasaanmu kepada orang yang kamu percaya.",
      "Atur jadwal harian yang realistis dan sisihkan waktu untuk istirahat.",
      "Pertimbangkan berbicara dengan dosen pendamping melalui fitur chat.",
      "Isi kuesioner DASS-21 untuk gambaran yang lebih lengkap."
    ],
    urgent: false
  },
  sedang_berat: {
    label: "Depresi sedang–berat",
    tone: "warning",
    title: "Terdeteksi tanda depresi sedang hingga berat",
    message: "Pola pada rekaman ini mirip dengan gejala depresi sedang–berat. Sebaiknya bicarakan hasil ini dengan tenaga profesional.",
    overview: `${resembles("mengalami gejala depresi sedang hingga berat")} Pada tingkat ini, dukungan tenaga profesional dapat sangat membantu.`,
    attention: [
      "Sedih berkepanjangan, putus asa, atau sulit menjalani aktivitas sehari-hari perlu ditangani, bukan ditahan sendiri.",
      "Perhatikan bila kuliah, hubungan, atau kesehatan fisik mulai terganggu."
    ],
    recommendations: [
      "Hubungi dosen pendamping melalui chat; dosen dapat meneruskan ke psikolog bila diperlukan.",
      "Jadwalkan konsultasi dengan psikolog atau layanan konseling kampus.",
      "Beri tahu orang terdekat yang kamu percaya; kamu tidak perlu menghadapi ini sendirian.",
      "Isi kuesioner DASS-21 agar tenaga profesional mendapat gambaran yang lebih lengkap."
    ],
    urgent: false
  },
  wajib_penanganan: {
    label: "Wajib penanganan",
    tone: "danger",
    title: "Perlu penanganan segera",
    message: "Pola pada rekaman ini mirip dengan kelompok yang memerlukan penanganan. Segera hubungi tenaga profesional.",
    overview: `${resembles("memerlukan penanganan lebih lanjut")} Hasil model bisa keliru, tetapi lebih aman bila kondisimu ditinjau langsung oleh psikolog atau psikiater.`,
    attention: [
      "Jika kamu memiliki pikiran untuk menyakiti diri, segera hubungi layanan darurat 112 atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8.",
      "Hindari menyendiri dalam waktu lama; tetap terhubung dengan orang yang kamu percaya."
    ],
    recommendations: [
      "Hubungi dosen pendamping atau psikolog sesegera mungkin melalui chat.",
      "Minta orang terdekat menemanimu saat mencari bantuan.",
      "Kunjungi layanan konseling kampus atau fasilitas kesehatan terdekat."
    ],
    urgent: true
  }
};

export const wellbeingTips = [
  { title: "Manajemen waktu", items: ["Buat jadwal harian yang realistis", "Tetapkan prioritas tugas", "Sisihkan waktu untuk istirahat"] },
  { title: "Self-care", items: ["Tidur cukup (7–8 jam)", "Makan teratur dan bergizi", "Olahraga ringan 30 menit/hari"] },
  { title: "Dukungan sosial", items: ["Jalin komunikasi dengan teman", "Bergabung dengan komunitas kampus", "Diskusi dengan dosen pembimbing"] }
];

// Hasil yang dijadikan kesimpulan; backend memakai urutan yang sama untuk alur konsultasi (predictVideoClass).
export function mainResult<T extends { model: string }>(results: T[]): T | undefined {
  return results.find((r) => r.model.startsWith("demo/")) ?? results.find((r) => r.model.startsWith("multiclass")) ?? results[0];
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
