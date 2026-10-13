import { Router } from "express";
import { createUser, listUsers } from "../controllers/adminController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const adminRoutes = Router();

adminRoutes.get("/users", authenticate, authorize(["admin"]), asyncHandler(listUsers));
adminRoutes.post("/users", authenticate, authorize(["admin"]), asyncHandler(createUser));
