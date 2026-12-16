import { normalizeIndonesianPhone } from "./phone";
import type { TranscriptEngine } from "./speech";
import type {
  AdminTestResultItem,
  AdminUser,
  Article,
  Assignment,
  AppNotification,
  CarePatientSummary,
  ChatMessage,
  DepressionStatus,
  DepressionStatusChange,
  Contact,
  ConversationSummary,
  FollowUpNote,
  FollowUpStatus,
  PatientProfileData,
  PatientRecord,
  SafeUser,
  VideoReportSummary,
  VideoScreening,
  ScreeningFeatures,
  BrowserScreeningResult,
  Phq9Result,
  VideoSession,
  VideoSessionDetail,
  ExpressionSummary
} from "./types";

const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000/api/v1";

// sessionStorage: login bertahan saat refresh dan hilang saat tab ditutup. Akses bisa melempar (situs diblokir/mode privat).
const tokenKey = "kalbu.token";
export let sessionExpired = false;

export function readStoredToken() {
  try {
    return sessionStorage.getItem(tokenKey);
  } catch {
    return null;
  }
}

export function storeToken(token: string | null) {
  if (token) sessionExpired = false;
  try {
    if (token) sessionStorage.setItem(tokenKey, token);
    else sessionStorage.removeItem(tokenKey);
  } catch {
    // Tanpa storage login tetap berlaku sampai halaman dimuat ulang.
  }
}

type ApiResult<T> = {
  data?: T;
  error?: {
    code: string;
    message: string;
  };
};

function expireSession() {
  if (!sessionExpired) {
    sessionExpired = true;
    storeToken(null);
    window.location.assign("/login?expired=1");
  }
  return new Error("Sesi berakhir. Silakan masuk lagi.");
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  if (response.status === 401 && token) throw expireSession();
  let result: ApiResult<T> | null = null;
  try {
    const body = (await response.json()) as unknown;
    if (body && typeof body === "object") {
      result = body as ApiResult<T>;
    }
  } catch {
    // Respons bukan JSON (mis. halaman galat proxy atau 429 teks biasa): ditangani di bawah.
  }
  if (!response.ok || !result || result.error) {
    if (response.status === 429) {
      throw new Error(result?.error?.message ?? "Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.");
    }
    throw new Error(result?.error?.message ?? "Permintaan gagal diproses. Silakan coba lagi.");
  }
  return result.data as T;
}

// fetch belum bisa melaporkan progres unggah, jadi berkas besar (rekaman video) diunggah lewat XHR dengan perlakuan respons yang sama
// seperti request(). onProgress menerima 0..1.
function upload<T>(path: string, body: Blob, token: string, onProgress?: (fraction: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `${baseUrl}${path}`);
    xhr.setRequestHeader("content-type", body.type || "video/webm");
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status === 401) {
        reject(expireSession());
        return;
      }
      let result: ApiResult<T> = {};
      try {
        result = JSON.parse(xhr.responseText) as ApiResult<T>;
      } catch {
        // Bukan JSON (mis. halaman galat proxy): ditolak di bawah.
      }
      if (xhr.status < 200 || xhr.status >= 300 || result.error) {
        const fallback = xhr.status === 429
          ? "Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi."
          : "Permintaan gagal diproses. Silakan coba lagi.";
        reject(new Error(result.error?.message ?? fallback));
      } else resolve(result.data as T);
    };
    xhr.onerror = () => reject(new Error("Rekaman gagal diunggah. Periksa koneksi internet, lalu rekam ulang."));
    xhr.send(body);
  });
}

export type AuthResponse = {
  user: SafeUser;
  token: string;
};

export type ArticlePayload = {
  title: string;
  excerpt: string;
  body: string;
  coverImageUrl: string;
  sourceName: string;
  status: "draft" | "published";
};

export const api = {
  login(email: string, password: string) {
    return request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
  },
  requestParentOtp(phone: string) {
    return request<{ message: string; retryAfterSeconds: number; expiresInSeconds: number }>("/auth/parent/request-otp", {
      method: "POST", body: JSON.stringify({ phone: normalizeIndonesianPhone(phone) })
    });
  },
  verifyParentOtp(phone: string, code: string) {
    return request<AuthResponse>("/auth/parent/verify-otp", {
      method: "POST", body: JSON.stringify({ phone: normalizeIndonesianPhone(phone), code })
    });
  },
  googleLogin(credential: string) {
    return request<AuthResponse>("/auth/google", { method: "POST", body: JSON.stringify({ credential }) });
  },
  register(payload: { email: string; password: string; fullName: string; parentWhatsapp: string }) {
    return request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ ...payload, parentWhatsapp: normalizeIndonesianPhone(payload.parentWhatsapp) })
    });
  },
  me(token: string) {
    return request<{ user: SafeUser }>("/auth/me", {}, token);
  },
  logout(token: string) {
    return request<{ success: boolean }>("/auth/logout", { method: "POST" }, token);
  },

  profile(token: string) {
    return request<{ user: SafeUser; profile: PatientProfileData | null }>("/profile", {}, token);
  },
  updateProfile(token: string, payload: Partial<PatientProfileData> & { fullName?: string; whatsapp?: string | null }) {
    return request<{ user: SafeUser; profile: PatientProfileData | null }>("/profile", {
      method: "PATCH",
      body: JSON.stringify({
        ...payload,
        phone: normalizeIndonesianPhone(payload.phone),
        parentWhatsapp: normalizeIndonesianPhone(payload.parentWhatsapp),
        whatsapp: normalizeIndonesianPhone(payload.whatsapp)
      })
    }, token);
  },
  changePassword(token: string, payload: { currentPassword: string; newPassword: string }) {
    return request<{ success: boolean }>("/profile/password", { method: "PUT", body: JSON.stringify(payload) }, token);
  },
  markTutorialSeen(token: string) {
    return request<{ success: boolean }>("/profile/tutorial-seen", { method: "PUT" }, token);
  },
  grantVideoConsent(token: string) {
    return request<{ consent: unknown }>("/videos/consent", { method: "POST" }, token);
  },
  startVideoSession(token: string) {
    return request<{ session: VideoSession }>("/videos/sessions", { method: "POST" }, token);
  },
  recordVideoSession(token: string, sessionId: string, metadata: {
    mimeType: string;
    durationMs: number;
    byteSize: number;
    transcript: string;
    transcriptEngine: TranscriptEngine | null;
    questionSetVersion: string | null;
    questionTimeline: { index: number; shownAtMs: number }[] | null;
    expressionSummary: ExpressionSummary | null;
  }) {
    return request<{ session: VideoSession }>(
      `/videos/sessions/${sessionId}/recorded`,
      { method: "PATCH", body: JSON.stringify(metadata) },
      token
    );
  },
  uploadVideoMedia(token: string, sessionId: string, media: Blob, onProgress?: (fraction: number) => void) {
    return upload<{ session: { id: string; status: string; byteSize: number } }>(`/videos/sessions/${sessionId}/media`, media, token, onProgress);
  },
  uploadVideoChunk(token: string, sessionId: string, chunk: Blob) {
    return request<Record<string, never>>(
      `/videos/sessions/${sessionId}/media/chunks`,
      { method: "POST", body: chunk, headers: { "content-type": chunk.type || "video/webm" } },
      token
    );
  },
  // Riwayat tes pasien sendiri (rekaman yang sudah diskrining) beserta perubahan statusnya.
  myVideoReports(token: string) {
    return request<{ videos: VideoReportSummary[]; statusChanges: DepressionStatusChange[] }>("/videos/reports", {}, token);
  },
  myVideoSessions(token: string) {
    return request<{ sessions: VideoSession[] }>("/videos/sessions", {}, token);
  },
  myVideoSession(token: string, sessionId: string) {
    return request<{ session: VideoSessionDetail }>(`/videos/sessions/${sessionId}`, {}, token);
  },
  // Video diambil sebagai blob karena <video src> tidak bisa mengirim header Authorization.
  async videoMedia(token: string, sessionId: string) {
    const response = await fetch(`${baseUrl}/videos/sessions/${sessionId}/media`, { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error("Video tidak dapat dimuat.");
    return response.blob();
  },
  prepareVideoScreening(token: string, sessionId: string) {
    return request<{ features: ScreeningFeatures; screening?: never } | { screening: VideoScreening; features?: never }>(
      `/videos/sessions/${sessionId}/screening/features`, { method: "POST" }, token
    );
  },
  submitVideoPhq9(token: string, sessionId: string, payload: { version: string; answers: number[] }) {
    return request<{ phq9: Phq9Result }>(`/videos/sessions/${sessionId}/phq9`, { method: "POST", body: JSON.stringify(payload) }, token);
  },
  screenVideo(token: string, sessionId: string, result?: BrowserScreeningResult) {
    return request<{ screening: VideoScreening }>(
      `/videos/sessions/${sessionId}/screening`, { method: "POST", body: result ? JSON.stringify(result) : undefined }, token
    );
  },
  assignments(token: string) {
    return request<{ assignments: Assignment[] }>("/collaboration/assignments", {}, token);
  },
  createAssignment(token: string, payload: { patientId: string; professionalId: string; notes?: string }) {
    return request<{ assignment: Assignment; conversationId: string }>("/collaboration/assignments", { method: "POST", body: JSON.stringify(payload) }, token);
  },
  closeAssignment(token: string, assignmentId: string) {
    return request<{ assignment: Assignment }>(`/collaboration/assignments/${assignmentId}/close`, { method: "PATCH" }, token);
  },
  contacts(token: string, search = "") {
    return request<{ contacts: Contact[] }>(`/collaboration/contacts${search ? `?search=${encodeURIComponent(search)}` : ""}`, {}, token);
  },
  startConversation(token: string, participantId: string) {
    return request<{ conversationId: string; created: boolean }>("/collaboration/conversations", { method: "POST", body: JSON.stringify({ participantId }) }, token);
  },
  startParentChat(token: string) {
    return request<{ conversationId: string; created: boolean }>("/collaboration/parent-chat", { method: "POST" }, token);
  },
  companions(token: string) {
    return request<{
      parentWhatsapp: string | null;
      parents: Array<{ id: string; fullName: string; role: string }>;
      professionals: Array<{ id: string; fullName: string; role: string }>;
    }>("/collaboration/companions", {}, token);
  },
  conversations(token: string, search = "") {
    return request<{ conversations: ConversationSummary[] }>(`/collaboration/conversations${search ? `?search=${encodeURIComponent(search)}` : ""}`, {}, token);
  },
  messages(token: string, conversationId: string) {
    return request<{ messages: ChatMessage[] }>(`/collaboration/conversations/${conversationId}/messages`, {}, token);
  },
  sendMessage(token: string, conversationId: string, body: string) {
    return request<{ message: ChatMessage }>(`/collaboration/conversations/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify({ body, clientMessageId: crypto.randomUUID() })
    }, token);
  },
  sendMediaMessage(token: string, conversationId: string, media: Blob) {
    return request<{ message: ChatMessage }>(
      `/collaboration/conversations/${conversationId}/messages/media`,
      { method: "POST", body: media, headers: { "content-type": media.type } },
      token
    );
  },
  async messageMedia(token: string, conversationId: string, messageId: string) {
    const response = await fetch(`${baseUrl}/collaboration/conversations/${conversationId}/messages/${messageId}/media`, { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error("Rekaman tidak dapat dimuat.");
    return response.blob();
  },
  notifications(token: string) {
    return request<{ notifications: AppNotification[] }>("/collaboration/notifications", {}, token);
  },
  markNotificationsRead(token: string) {
    return request<{ success: boolean }>("/collaboration/notifications/read", { method: "POST" }, token);
  },
  carePatients(token: string) {
    return request<{ patients: CarePatientSummary[] }>("/care/patients", {}, token);
  },
  async careVideoMedia(token: string, sessionId: string) {
    const response = await fetch(`${baseUrl}/care/videos/${sessionId}/media`, { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error("Rekaman tidak dapat dimuat.");
    return response.blob();
  },

  careVideoSession(token: string, patientId: string, sessionId: string) {
    return request<{ session: VideoSessionDetail }>(`/care/patients/${encodeURIComponent(patientId)}/videos/${encodeURIComponent(sessionId)}`, {}, token);
  },
  patientRecord(token: string, patientId: string) {
    return request<PatientRecord>(`/care/patients/${encodeURIComponent(patientId)}`, {}, token);
  },
  createFollowUp(token: string, videoSessionId: string, payload: { status: FollowUpStatus; note: string }) {
    return request<{ followUp: FollowUpNote }>(`/care/videos/${videoSessionId}/follow-ups`, { method: "POST", body: JSON.stringify(payload) }, token);
  },
  updateFollowUp(token: string, followUpId: string, payload: { status: FollowUpStatus; note: string }) {
    return request<{ followUp: FollowUpNote }>(`/care/follow-ups/${followUpId}`, { method: "PUT", body: JSON.stringify(payload) }, token);
  },
  updateDepressionStatus(token: string, sessionId: string, depressionStatus: DepressionStatus, note: string) {
    return request<{ depressionStatus: DepressionStatus }>(`/care/videos/${sessionId}/depression-status`, { method: "PATCH", body: JSON.stringify({ depressionStatus, note }) }, token);
  },
  adminUsers(token: string) {
    return request<{ users: AdminUser[] }>("/admin/users", {}, token);
  },
  adminGetUserPassword(token: string, userId: string) {
    return request<{ id: string; password: string | null }>(`/admin/users/${encodeURIComponent(userId)}/password`, {}, token);
  },
  adminUpdateUserPassword(token: string, userId: string, newPassword: string) {
    return request<{ id: string; hasStoredPassword: boolean }>(`/admin/users/${encodeURIComponent(userId)}/password`, {
      method: "PUT",
      body: JSON.stringify({ newPassword })
    }, token);
  },
  adminTestResults(token: string) {
    return request<{ results: AdminTestResultItem[] }>("/admin/test-results", {}, token);
  },
  createStaffUser(
    token: string,
    payload: { fullName: string; email: string; password: string; role: "psychologist" | "psychiatrist" | "psychiatric_nurse" | "parent"; whatsapp?: string }
  ) {
    return request<{ user: AdminUser }>("/admin/users", { method: "POST", body: JSON.stringify({ ...payload, whatsapp: normalizeIndonesianPhone(payload.whatsapp) }) }, token);
  },
  updateStaffWhatsapp(token: string, userId: string, whatsapp: string | null) {
    return request<{ user: { id: string; whatsapp: string | null } }>(`/admin/users/${userId}/whatsapp`, {
      method: "PATCH",
      body: JSON.stringify({ whatsapp: normalizeIndonesianPhone(whatsapp) })
    }, token);
  },
  deleteAdminUser(token: string, userId: string) {
    return request<{ deleted: boolean }>(`/admin/users/${userId}`, { method: "DELETE" }, token);
  },
  articles() {
    return request<{ articles: Article[] }>("/articles");
  },
  article(slug: string) {
    return request<{ article: Article }>(`/articles/${slug}`);
  },
  myArticles(token: string) {
    return request<{ articles: Article[] }>("/articles/mine", {}, token);
  },
  createArticle(token: string, payload: ArticlePayload) {
    return request<{ article: Article }>("/articles", { method: "POST", body: JSON.stringify(payload) }, token);
  },
  deleteArticle(token: string, articleId: number) {
    return request<{ deleted: boolean }>(`/articles/${articleId}`, { method: "DELETE" }, token);
  },
  updateArticle(token: string, articleId: number, payload: ArticlePayload) {
    return request<{ article: Article }>(`/articles/${articleId}`, { method: "PATCH", body: JSON.stringify(payload) }, token);
  }
};
