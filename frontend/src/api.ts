import type { Article, QuestionnaireReport, QuestionnaireVersion, SafeUser, VideoSession } from "./types";

const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000/api/v1";

type ApiResult<T> = {
  data?: T;
  error?: {
    code: string;
    message: string;
  };
};

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  const result = (await response.json()) as ApiResult<T>;
  if (!response.ok || result.error) {
    throw new Error(result.error?.message ?? "Request failed");
  }
  return result.data as T;
}

export type AuthResponse = {
  user: SafeUser;
  token: string;
};

export const api = {
  login(email: string, password: string) {
    return request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
  },
  register(payload: { email: string; password: string; fullName: string; studentId?: string }) {
    return request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  me(token: string) {
    return request<{ user: SafeUser }>("/auth/me", {}, token);
  },
  logout(token: string) {
    return request<{ success: boolean }>("/auth/logout", { method: "POST" }, token);
  },
  activeQuestionnaire(token: string) {
    return request<{ questionnaire: QuestionnaireVersion | null; openQuestions: string[] }>("/questionnaires/active", {}, token);
  },
  grantQuestionnaireConsent(token: string) {
    return request<{ consent: unknown }>("/questionnaires/consent", { method: "POST" }, token);
  },
  startQuestionnaireSession(token: string) {
    return request<{ session: { id: string; status: string } }>("/questionnaires/sessions", { method: "POST" }, token);
  },
  submitQuestionnaire(token: string, sessionId: string, answers: Array<{ questionId: string; value: number }>) {
    return request<{ report: QuestionnaireReport }>(
      `/questionnaires/sessions/${sessionId}/submit`,
      {
        method: "POST",
        body: JSON.stringify({ answers })
      },
      token
    );
  },
  myQuestionnaireReports(token: string) {
    return request<{ reports: QuestionnaireReport[] }>("/questionnaires/reports", {}, token);
  },
  grantVideoConsent(token: string) {
    return request<{ consent: unknown }>("/videos/consent", { method: "POST" }, token);
  },
  startVideoSession(token: string) {
    return request<{ session: VideoSession }>("/videos/sessions", { method: "POST" }, token);
  },
  recordVideoSession(token: string, sessionId: string, metadata: { mimeType: string; durationMs: number; byteSize: number }) {
    return request<{ session: VideoSession }>(
      `/videos/sessions/${sessionId}/recorded`,
      { method: "PATCH", body: JSON.stringify(metadata) },
      token
    );
  },
  uploadVideoMedia(token: string, sessionId: string, media: Blob) {
    return request<{ session: { id: string; status: string; byteSize: number } }>(
      `/videos/sessions/${sessionId}/media`,
      { method: "PUT", body: media, headers: { "content-type": media.type || "video/webm" } },
      token
    );
  },
  assignments(token: string) {
    return request<{ assignments: Array<{ id: string; patientId: string; professionalId: string; conversationId: string; status: string; notes: string | null }> }>("/collaboration/assignments", {}, token);
  },
  createAssignment(token: string, payload: { patientId: string; professionalId: string; notes?: string }) {
    return request<{ assignment: unknown; conversation: unknown }>("/collaboration/assignments", { method: "POST", body: JSON.stringify(payload) }, token);
  },
  conversations(token: string) {
    return request<{ conversations: Array<{ id: string; subject: string | null }> }>("/collaboration/conversations", {}, token);
  },
  messages(token: string, conversationId: string) {
    return request<{ messages: Array<{ id: string; senderId: string; body: string; createdAt: string }> }>(`/collaboration/conversations/${conversationId}/messages`, {}, token);
  },
  sendMessage(token: string, conversationId: string, body: string) {
    return request<{ message: unknown }>(`/collaboration/conversations/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify({ body, clientMessageId: crypto.randomUUID() })
    }, token);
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
  createArticle(token: string, payload: { title: string; excerpt: string; body: string; status: "draft" | "published" }) {
    return request<{ article: Article }>("/articles", { method: "POST", body: JSON.stringify(payload) }, token);
  },
  updateArticle(token: string, articleId: number, payload: { title: string; excerpt: string; body: string; status: "draft" | "published" }) {
    return request<{ article: Article }>(`/articles/${articleId}`, { method: "PATCH", body: JSON.stringify(payload) }, token);
  }
};
