import { Article, type ArticleStatus } from "../models/index.js";
import { HttpError } from "../errors/httpError.js";
import { writeAudit } from "./auditService.js";
import type { ArticleInput } from "../validators/articleValidators.js";

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 170);
  return base || "edukasi-mental";
}

async function uniqueSlug(title: string, excludedId?: number) {
  const base = slugify(title);
  let slug = base;
  let suffix = 2;
  while (await Article.findOne({ where: { slug } })) {
    if (excludedId) {
      const existing = await Article.findOne({ where: { slug } });
      if (existing?.id === excludedId) return slug;
    }
    slug = `${base}-${suffix++}`;
  }
  return slug;
}

export function listPublishedArticles(limit = 12) {
  return Article.findAll({
    where: { status: "published" as ArticleStatus },
    attributes: ["id", "title", "slug", "excerpt", "publishedAt", "createdAt"],
    order: [["publishedAt", "DESC"]],
    limit
  });
}

export async function getPublishedArticle(slug: string) {
  const article = await Article.findOne({ where: { slug, status: "published" } });
  if (!article) throw new HttpError(404, "ARTICLE_NOT_FOUND", "Article not found");
  return article;
}

export function listMyArticles(authorId: string) {
  return Article.findAll({ where: { authorId }, order: [["updatedAt", "DESC"]] });
}

export async function createArticle(authorId: string, input: ArticleInput) {
  const status = input.status;
  const article = await Article.create({
    authorId: Number(authorId),
    ...input,
    slug: await uniqueSlug(input.title),
    publishedAt: status === "published" ? new Date() : null
  });
  await writeAudit({ actorUserId: authorId, action: "article.created", targetType: "article", targetId: String(article.id) });
  return article;
}

export async function updateArticle(authorId: string, articleId: string, input: ArticleInput) {
  const article = await Article.findOne({ where: { id: articleId, authorId } });
  if (!article) throw new HttpError(404, "ARTICLE_NOT_FOUND", "Article not found");
  await article.update({
    ...input,
    slug: await uniqueSlug(input.title, article.id),
    publishedAt: input.status === "published" ? article.publishedAt ?? new Date() : null
  });
  await writeAudit({ actorUserId: authorId, action: "article.updated", targetType: "article", targetId: String(article.id) });
  return article;
}
