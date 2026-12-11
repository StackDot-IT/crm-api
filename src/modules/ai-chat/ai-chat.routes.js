/**
 * AI Chat Routes
 */

import express from "express";
import {
  sendMessage,
  getConversations,
  getConversation,
  deleteConversation,
  healthCheck,
  executeAction,
} from "./ai-chat.controller.js";
import { authenticate } from "../../middleware/Authenticate.js";

const router = express.Router();

/**
 * All routes require authentication
 */
router.use(authenticate);

/**
 * AI Chat endpoints - ACTIVE
 */
router.post("/message", sendMessage);
router.get("/conversations", getConversations);
router.get("/conversation/:conversationId", getConversation);
router.delete("/conversation/:conversationId", deleteConversation);
router.post("/action", executeAction);
router.post("/health", healthCheck);

export default router;
