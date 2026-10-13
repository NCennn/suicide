import { HttpError } from "../errors/httpError.js";

export type ArticleInput = {
  title: string;
  excerpt: string;
  body: string;
  coverImageUrl: string | null;
  sourceName: string | null;
  status: "draft" | "published";
};

function text(value: unknown, field: string, maxLength: number) {
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > maxLength) {
    throw new HttpError(400, "INVALID_ARTICLE", `${field} is invalid`);
  }
  return value.trim();
}

function optionalText(value: unknown, field: string, maxLength: number) {
  if (value === undefined || value === null || value === "") return null;
  return text(value, field, maxLength);
}

// Sampul hanya dari aset statis frontend (/articles/...) atau URL https, agar tidak bisa memuat skema lain (javascript:, data:).
function coverImageUrl(value: unknown) {
  const url = optionalText(value, "coverImageUrl", 255);
  if (url && !/^(\/articles\/[\w.-]+|https:\/\/[^\s"'<>]+)$/.test(url)) {
    throw new HttpError(400, "INVALID_ARTICLE", "coverImageUrl is invalid");
  }
  return url;
}

export function validateArticleInput(body: unknown): ArticleInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_ARTICLE", "Article data is required");
  const input = body as Record<string, unknown>;
  const status = input.status ?? "draft";
  if (status !== "draft" && status !== "published") {
    throw new HttpError(400, "INVALID_ARTICLE", "status is invalid");
  }
  return {
    title: text(input.title, "title", 180),
    excerpt: text(input.excerpt, "excerpt", 600),
    body: text(input.body, "body", 20000),
    coverImageUrl: coverImageUrl(input.coverImageUrl),
    sourceName: optionalText(input.sourceName, "sourceName", 120),
    status
  };
}
