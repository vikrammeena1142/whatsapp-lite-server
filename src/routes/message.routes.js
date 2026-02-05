import express from "express";
import {
  sendMessage,
  getMessages,
  markMessagesAsRead,
  deleteMessage,
  updateMessage
} from "../controllers/message.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { sendMessageValidation } from "../middlewares/validation.middleware.js";

const router = express.Router();

// All routes are protected
router.use(protect);

router.post("/", sendMessageValidation, sendMessage);

router.get("/:chatId", getMessages);

router.post("/read", markMessagesAsRead);

router.delete("/:messageId", deleteMessage);

router.patch("/:messageId", updateMessage);

export default router;