import express from "express";
import {
  register,
  login,
  getMe,
  logout,
  searchUsers
} from "../controllers/auth.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import {
  registerValidation,
  loginValidation
} from "../middlewares/validation.middleware.js";

const router = express.Router();

// Public routes
router.post("/register", registerValidation, register);
router.post("/login", loginValidation, login);

// Protected routes
router.get("/me", protect, getMe);
router.post("/logout", protect, logout);
router.get("/users/search", protect, searchUsers);

export default router;