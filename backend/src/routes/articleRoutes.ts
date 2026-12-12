import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { professionalRoles } from "../models/roles.js";
import {
  createArticleController,
  deleteArticleController,
  listMyArticlesController,
  listPublishedArticlesController,
  publishedArticleDetailController,
  updateArticleController
} from "../controllers/articleController.js";

export const articleRoutes = Router();

const articleEditors = ["admin", ...professionalRoles] as const;

articleRoutes.get("/", asyncHandler(listPublishedArticlesController));
articleRoutes.get("/mine", authenticate, authorize([...articleEditors]), asyncHandler(listMyArticlesController));
articleRoutes.post("/", authenticate, authorize([...articleEditors]), asyncHandler(createArticleController));
articleRoutes.patch("/:articleId", authenticate, authorize([...articleEditors]), asyncHandler(updateArticleController));
articleRoutes.delete("/:articleId", authenticate, authorize(["admin"]), asyncHandler(deleteArticleController));
articleRoutes.get("/:slug", asyncHandler(publishedArticleDetailController));
