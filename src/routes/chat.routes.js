import express from "express";
import {
  getChats,
  createChat,
  getChatById,
  deleteChat
} from "../controllers/chat.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const router = express.Router();

// All routes are protected
router.use(protect);

router.route("/").get(getChats).post(createChat);

router.route("/:chatId").get(getChatById).delete(deleteChat);

export default router;