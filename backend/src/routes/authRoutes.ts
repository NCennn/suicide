import { Router } from "express";
import { googleLogin, loginUser, logout, me, register } from "../controllers/authController.js";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

import { requestOtp, verifyOtp } from "../controllers/parentLoginController.js";

export const authRoutes = Router();

authRoutes.post("/parent/request-otp", asyncHandler(requestOtp));
authRoutes.post("/parent/verify-otp", asyncHandler(verifyOtp));
authRoutes.post("/register", asyncHandler(register));
authRoutes.post("/login", asyncHandler(loginUser));
authRoutes.post("/google", asyncHandler(googleLogin));
authRoutes.post("/logout", authenticate, asyncHandler(logout));
authRoutes.get("/me", authenticate, asyncHandler(me));
