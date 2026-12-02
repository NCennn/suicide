import { Router } from "express";
import {
  createCampusLeaderController,
  createUser,
  deleteCampusLeaderController,
  deleteUser,
  listCampusLeadersController,
  listUsers,
  updateUserWhatsapp
} from "../controllers/adminController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const adminRoutes = Router();

adminRoutes.get("/users", authenticate, authorize(["admin"]), asyncHandler(listUsers));
adminRoutes.post("/users", authenticate, authorize(["admin"]), asyncHandler(createUser));
adminRoutes.patch("/users/:userId/whatsapp", authenticate, authorize(["admin"]), asyncHandler(updateUserWhatsapp));
adminRoutes.delete("/users/:userId", authenticate, authorize(["admin"]), asyncHandler(deleteUser));
// Kontak pimpinan kampus (rektorat/dekan/kaprodi) penerima WhatsApp hasil tes.
adminRoutes.get("/campus-leaders", authenticate, authorize(["admin"]), asyncHandler(listCampusLeadersController));
adminRoutes.post("/campus-leaders", authenticate, authorize(["admin"]), asyncHandler(createCampusLeaderController));
adminRoutes.delete("/campus-leaders/:contactId", authenticate, authorize(["admin"]), asyncHandler(deleteCampusLeaderController));
