import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";
import { validateArticleInput } from "../validators/articleValidators.js";
import { createArticle, deleteArticle, getPublishedArticle, listMyArticles, listPublishedArticles, updateArticle } from "../services/articleService.js";

function requireUser(req: Request) {
  if (!req.user) throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  return req.user;
}

export async function listPublishedArticlesController(_req: Request, res: Response) {
  res.json(ok({ articles: await listPublishedArticles() }));
}

export async function publishedArticleDetailController(req: Request, res: Response) {
  res.json(ok({ article: await getPublishedArticle(req.params.slug) }));
}

export async function listMyArticlesController(req: Request, res: Response) {
  res.json(ok({ articles: await listMyArticles(requireUser(req)) }));
}

export async function createArticleController(req: Request, res: Response) {
  const current = requireUser(req);
  res.status(201).json(ok({ article: await createArticle(current.id, validateArticleInput(req.body)) }));
}

export async function updateArticleController(req: Request, res: Response) {
  const current = requireUser(req);
  res.json(ok({ article: await updateArticle(current, req.params.articleId, validateArticleInput(req.body)) }));
}

export async function deleteArticleController(req: Request, res: Response) {
  await deleteArticle(requireUser(req), req.params.articleId);
  res.json(ok({ deleted: true }));
}
