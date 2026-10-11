import { HttpError } from "../errors/httpError.js";

export type ArticleInput = {
  title: string;
  excerpt: string;
  body: string;
  status: "draft" | "published";
};

function text(value: unknown, field: string, maxLength: number) {
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > maxLength) {
    throw new HttpError(400, "INVALID_ARTICLE", `${field} is invalid`);
  }
  return value.trim();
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
    status
  };
}
