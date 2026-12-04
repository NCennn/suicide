import { Router } from "express";
import { forgotPassword, googleLogin, loginUser, logout, me, register, resetPasswordController } from "../controllers/authController.js";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requestParentOtpController, verifyParentOtpController } from "../controllers/parentOtpController.js";

export const authRoutes = Router();

authRoutes.post("/register", asyncHandler(register));
authRoutes.post("/login", asyncHandler(loginUser));
authRoutes.post("/parent/request-otp", asyncHandler(requestParentOtpController));
authRoutes.post("/parent/verify-otp", asyncHandler(verifyParentOtpController));
authRoutes.post("/google", asyncHandler(googleLogin));
authRoutes.post("/forgot-password", asyncHandler(forgotPassword));
authRoutes.post("/reset-password", asyncHandler(resetPasswordController));
authRoutes.post("/logout", authenticate, asyncHandler(logout));
authRoutes.get("/me", authenticate, asyncHandler(me));
