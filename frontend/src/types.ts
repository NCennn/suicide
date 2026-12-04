export type Role = "patient" | "lecturer" | "psychologist" | "external_psychologist" | "psychiatrist" | "psychiatric_nurse" | "parent" | "admin";

export type SafeUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
  // Akun profesional buatan admin: password wajib diganti sebelum memakai platform.
  mustChangePassword?: boolean;
  // false: video panduan peran dibuka otomatis di dashboard.
  tutorialSeen?: boolean;
  // Hanya dari /profile: nomor notifikasi WhatsApp profesional.
  whatsapp?: string | null;
};

export type ConsultationTrack = "lecturer_only" | "lecturer_then_psychologist";
export type ConsultationStepState = "done" | "current" | "upcoming" | "skipped";
// Kunci sama dengan kelas di videoReportTemplates (label dan warna status).
export type DepressionStatus = "tidak_krisis" | "krisis" | "percobaan_bunuh_diri";

export type Consultation = {
  id: string;
  track: ConsultationTrack;
  status: "with_lecturer" | "with_psychologist" | "with_external_psychologist" | "with_psychiatrist" | "completed";
  // null = alur lama sebelum tes terpadu.
  depressionStatus: DepressionStatus | null;
  steps: Array<{ label: string; state: ConsultationStepState }>;
  recommendedAt: string | null;
  externalPsychologistRecommendedAt: string | null;
  psychiatristRecommendedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
  // Hanya di laporan lengkap: profesional tahap saat ini; null bila belum ditetapkan atau alur selesai.
  professional?: Pick<Person, "fullName" | "role"> | null;
};

export type PatientProfileData = {
  studentId: string | null;
  university: string | null;
  sex: "male" | "female" | null;
  age?: number | null;
  activity?: string | null;
  phone: string | null;
  // Hanya dikirim ke pemilik profil.
  parentWhatsapp?: string | null;
  faculty?: string | null;
  studyProgram?: string | null;
};

export type Person = { id: string; fullName: string; role: Role };

export type Contact = Person & {
  conversationId: string | null;
  // Hanya untuk pasien: profesional yang sedang mendampingi selama alur konsultasi terbaru belum selesai.
  inConsultation: boolean;
  // Hanya rekan pendamping (bagi profesional): pasien yang sama-sama didampingi, selama kasusnya belum selesai.
  patients?: Array<{ id: string; fullName: string }>;
};

export type ConversationSummary = {
  id: string;
  subject: string | null;
  participants: Person[];
  lastMessage: { body: string; mediaKind: MediaNoteKind | null; senderId: string; createdAt: string } | null;
  lastActivityAt: string;
  // Ada pesan baru dari lawan bicara sejak percakapan terakhir dibuka (dihitung server).
  unread: boolean;
};

export type MediaNoteKind = "voice" | "video";

export type ChatMessage = { id: string; senderId: string; body: string; mediaKind: MediaNoteKind | null; mediaMime: string | null; createdAt: string };

export type CampusLeaderContact = {
  id: string;
  name: string;
  level: "rector" | "dean" | "head_of_program";
  faculty: string | null;
  studyProgram: string | null;
  whatsapp: string;
};

export type Assignment = {
  id: string;
  status: "active" | "closed";
  notes: string | null;
  conversationId: string;
  createdAt: string;
  patient: { id: string; fullName: string } | null;
  professional: Person | null;
};

export type FollowUpStatus = "no_action" | "periodic_monitoring" | "psychologist_referral" | "external_psychologist" | "psychiatrist_referral" | "completed";

export type FollowUpNote = {
  id: string;
  videoSessionId: string;
  status: FollowUpStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
  author: Person | null;
};

// Perubahan status depresi oleh psikolog internal, psikolog, atau psikiater; tampil di Riwayat tes di bawah tes yang bersangkutan,
// masing-masing dengan laporan peninjauan (Docs/06 keputusan P).
export type DepressionStatusChange = {
  id: string;
  videoSessionId: string;
  from: DepressionStatus;
  to: DepressionStatus;
  // Alasan dari profesional; null untuk perubahan sebelum alasan diwajibkan, atau di laporan WhatsApp tanpa consent v0.6.
  note: string | null;
  changedAt: string;
  changedBy: Pick<Person, "fullName" | "role"> | null;
};

export type AppNotification = {
  id: string;
  type: string;
  payload: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
};

export type CarePatientSummary = {
  // null untuk admin: daftar semua pasien, tanpa penugasan.
  assignmentId: string | null;
  assignedAt: string | null;
  patient: { id: string; fullName: string; studentId: string | null; university: string | null };
  lastReportAt: string | null;
  reportCount: number;
  // Status alur konsultasi tes terbaru; null bila pasien belum punya tes.
  consultationStatus: Consultation["status"] | null;
  // Status risiko dari alur yang sama; null bila belum ada tes.
  depressionStatus: DepressionStatus | null;
};

// Satu tes = satu rekaman yang sudah diskrining; tanpa transkrip atau media.
export type VideoReportSummary = {
  id: string;
  recordedAt: string | null;
  results: Array<Pick<VideoScreening["results"][number], "model" | "prediction" | "probabilities">>;
  disclaimer: string | null;
  consultation: Consultation | null;
  simulation?: VideoScreening["simulation"];
};

export type PatientRecord = {
  patient: { id: string; fullName: string; email: string } & PatientProfileData;
  // Terbaru dulu.
  videos: VideoReportSummary[];
  followUps: FollowUpNote[];
  statusChanges: DepressionStatusChange[];
};

export type AdminUser = { id: string; email: string; fullName: string; role: Role; status: string };

export type VideoSession = {
  id: string;
  status: "recording" | "recorded" | "failed";
  mimeType: string | null;
  durationMs: number | null;
  byteSize: number | null;
  startedAt: string;
  recordedAt: string | null;
  screeningReport?: VideoScreening | null;
};

export type VideoScreening = {
  simulation?: {
    ruleVersion: "phq9-model-simulation-v1";
    phq9Score: number;
    modelPrediction: DepressionStatus;
    prediction: DepressionStatus;
  };
  originalModelReport?: Omit<VideoScreening, "simulation" | "originalModelReport">;
  results: {
    model: string;
    probabilities?: Record<string, number>;
    prediction: string;
    model_test_scores?: Record<string, number> | null;
  }[];
  disclaimer: string;
  // Transkrip Whisper dari server; lebih lengkap daripada transkrip browser.
  transcript?: string;
  whisper_model?: string;
};

export type ExpressionSummary = Partial<Record<"Senang" | "Sedih" | "Marah" | "Netral" | "Tidak terdeteksi", number>>;

export type ScreeningFeatures = {
  modelId: string;
  inputs: { teks: number[]; visual_mean: number[]; teks_available: boolean; visual_mean_available: boolean };
};
export type BrowserScreeningResult = { modelId: string; probabilities: number[] };
export type Phq9Result = { version: string; answers: number[]; totalScore: number; submittedAt: string };

export type VideoSessionDetail = {
  id: string;
  mimeType: string | null;
  durationMs: number | null;
  transcript: string | null;
  transcriptEngine: "on-device" | "cloud" | null;
  questionSetVersion: string | null;
  questionTimeline: { index: number; shownAtMs: number }[] | null;
  expressionSummary: ExpressionSummary | null;
  screeningReport: VideoScreening | null;
  phq9?: Phq9Result | null;
  recordedAt: string | null;
  hasMedia: boolean;
  consultation: Consultation | null;
  // Terbaru dulu; bila ada, laporan dibuka sebagai laporan peninjauan (Docs/06 keputusan P).
  statusChanges: DepressionStatusChange[];
};

export type Article = {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  coverImageUrl: string | null;
  sourceName: string | null;
  body?: string;
  status?: "draft" | "published";
  publishedAt: string | null;
  createdAt: string;
  updatedAt?: string;
};
