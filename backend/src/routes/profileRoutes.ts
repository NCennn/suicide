import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { changePasswordController, getProfileController, updateProfileController } from "../controllers/profileController.js";

export const profileRoutes = Router();
profileRoutes.use(authenticate);
profileRoutes.get("/", asyncHandler(getProfileController));
profileRoutes.patch("/", asyncHandler(updateProfileController));
profileRoutes.put("/password", asyncHandler(changePasswordController));
