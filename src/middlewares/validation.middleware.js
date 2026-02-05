import { body } from "express-validator";

/**
 * Validation rules for user registration
 */
export const registerValidation = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ min: 2, max: 50 })
    .withMessage("Name must be between 2 and 50 characters"),

  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Please provide a valid email")
    .normalizeEmail(),

  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters")
];

/**
 * Validation rules for user login
 */
export const loginValidation = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Please provide a valid email")
    .normalizeEmail(),

  body("password").notEmpty().withMessage("Password is required")
];

/**
 * Validation rules for sending a message
 */
export const sendMessageValidation = [
  body("chatId").notEmpty().withMessage("Chat ID is required"),

  body("receiverId").notEmpty().withMessage("Receiver ID is required"),

  body("text")
    .if(body("type").equals("text"))
    .trim()
    .notEmpty()
    .withMessage("Text is required for text messages")
    .isLength({ max: 5000 })
    .withMessage("Message cannot exceed 5000 characters"),

  body("type")
    .optional()
    .isIn(["text", "image", "video", "file", "audio"])
    .withMessage("Invalid message type")
];