export type Role = "patient" | "lecturer" | "psychologist" | "admin";

export type SafeUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
};

export type QuestionnaireQuestion = {
  id: string;
  itemNumber: number;
  prompt: string;
  minScore: number;
  maxScore: number;
};

export type QuestionnaireVersion = {
  id: string;
  title: string;
  instrumentVersion: string;
  scoringVersion: string;
  disclaimer: string;
  questions: QuestionnaireQuestion[];
};

export type QuestionnaireReport = {
  id: string;
  sessionId: string;
  status: string;
  scores: Record<string, number>;
  scoringVersion: string;
  createdAt: string;
};

export type VideoSession = {
  id: string;
  status: "recording" | "recorded" | "failed";
  mimeType: string | null;
  durationMs: number | null;
  byteSize: number | null;
  startedAt: string;
  recordedAt: string | null;
};

export type Article = {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  body?: string;
  status?: "draft" | "published";
  publishedAt: string | null;
  createdAt: string;
  updatedAt?: string;
};
