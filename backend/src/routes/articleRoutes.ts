import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import {
  createArticleController,
  deleteArticleController,
  listMyArticlesController,
  listPublishedArticlesController,
  publishedArticleDetailController,
  updateArticleController
} from "../controllers/articleController.js";

export const articleRoutes = Router();

articleRoutes.get("/", asyncHandler(listPublishedArticlesController));
articleRoutes.get("/mine", authenticate, authorize(["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"]), asyncHandler(listMyArticlesController));
articleRoutes.post("/", authenticate, authorize(["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"]), asyncHandler(createArticleController));
articleRoutes.patch("/:articleId", authenticate, authorize(["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"]), asyncHandler(updateArticleController));
articleRoutes.delete("/:articleId", authenticate, authorize(["admin"]), asyncHandler(deleteArticleController));
articleRoutes.get("/:slug", asyncHandler(publishedArticleDetailController));
