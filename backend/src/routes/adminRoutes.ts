import { Router } from "express";
import {
  createUser,
  deleteUser,
  getUserPassword,
  listTestResults,
  listUsers,
  updateUserPassword,
  updateUserWhatsapp
} from "../controllers/adminController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const adminRoutes = Router();

adminRoutes.get("/users", authenticate, authorize(["admin"]), asyncHandler(listUsers));
adminRoutes.post("/users", authenticate, authorize(["admin"]), asyncHandler(createUser));
adminRoutes.get("/users/:userId/password", authenticate, authorize(["admin"]), asyncHandler(getUserPassword));
adminRoutes.put("/users/:userId/password", authenticate, authorize(["admin"]), asyncHandler(updateUserPassword));
adminRoutes.patch("/users/:userId/whatsapp", authenticate, authorize(["admin"]), asyncHandler(updateUserWhatsapp));
adminRoutes.delete("/users/:userId", authenticate, authorize(["admin"]), asyncHandler(deleteUser));
adminRoutes.get("/test-results", authenticate, authorize(["admin"]), asyncHandler(listTestResults));
