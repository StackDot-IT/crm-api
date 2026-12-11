/**
 * AI Chat Controller
 * Handles chat endpoints and conversation management
 */

import nvidiaService from "../../services/ai/nvidia.service.js";
import promptEngine from "../../services/ai/prompt-engine.service.js";
import crmConnector from "../../services/ai/crm-connector.service.js";
import prisma from "../../config/db.js";
import { logger } from "../../config/logger.js";

/**
 * POST /api/ai-chat/message
 * Send a message to the AI assistant
 */
export const sendMessage = async (req, res) => {
  try {
    const { message, conversationId } = req.body;
    const userId = req.user?.id;
    let companyId = req.user?.companyId;
    let branchId = req.user?.branchId;

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty",
      });
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    // For SUPER_ADMIN, use the first company (or allow selection)
    if (!companyId && req.user?.primaryRole === "SUPER_ADMIN") {
      const firstCompany = await prisma.company.findFirst({
        select: { id: true },
      });
      companyId = firstCompany?.id;
    }

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company context required for AI Chat",
      });
    }

    logger.info("New AI chat message", {
      userId,
      companyId,
      messageLength: message.length,
    });

    // Get or create conversation
    let conversation = null;
    let isNewConversation = false;

    if (conversationId) {
      conversation = await prisma.aiConversation.findUnique({
        where: { id: conversationId },
        include: { messages: { orderBy: { createdAt: "asc" } } },
      });

      if (!conversation || conversation.userId !== userId) {
        return res.status(403).json({
          success: false,
          message: "Conversation not found or unauthorized",
        });
      }
    } else {
      isNewConversation = true;
      conversation = await prisma.aiConversation.create({
        data: {
          userId,
          companyId,
          branchId,
          title: message.substring(0, 100),
        },
      });
      // Initialize messages array for new conversation
      conversation.messages = [];
    }

    // Store user message
    const userMsg = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: message,
        tokens: Math.ceil(message.length / 4), // Rough estimate
      },
    });

    // Get user, company, branch for context
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true },
    });

    const branch = branchId
      ? await prisma.branch.findUnique({
          where: { id: branchId },
          select: { id: true, name: true },
        })
      : null;

    // Build RAG context
    const ragContext = await promptEngine.buildRAGContext(
      message,
      user,
      company,
      branch
    );

    // Get conversation history (last 10 messages)
    const history = conversation.messages.map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    // Generate AI response
    const enhancedPrompt = promptEngine.buildEnhancedPrompt(
      ragContext,
      message
    );

    const aiResponse = await nvidiaService.chat(
      enhancedPrompt,
      history,
      ragContext
    );

    // Store AI message
    const aiMsg = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: aiResponse,
        tokens: Math.ceil(aiResponse.length / 4),
        ragContext: JSON.stringify(ragContext.classification),
      },
    });

    // Update conversation with correct message count
    const totalMessages = await prisma.aiMessage.count({
      where: { conversationId: conversation.id },
    });

    await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: {
        updatedAt: new Date(),
        messageCount: totalMessages,
      },
    });

    logger.info("AI response generated", {
      conversationId: conversation.id,
      userId,
      responseLength: aiResponse.length,
    });

    return res.status(200).json({
      success: true,
      data: {
        conversationId: conversation.id,
        isNewConversation,
        userMessage: {
          id: userMsg.id,
          role: "user",
          content: message,
          createdAt: userMsg.createdAt,
        },
        aiMessage: {
          id: aiMsg.id,
          role: "assistant",
          content: aiResponse,
          createdAt: aiMsg.createdAt,
        },
        ragContext: ragContext.classification,
      },
    });
  } catch (error) {
    logger.error("Chat endpoint error:", {
      error: error.message,
      stack: error.stack,
    });

    return res.status(500).json({
      success: false,
      message: "Failed to process message. Please try again.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

/**
 * GET /api/ai-chat/conversations
 * Get user's chat conversations (filtered by role)
 */
export const getConversations = async (req, res) => {
  try {
    const userId = req.user?.id;
    const companyId = req.user?.companyId;
    const branchId = req.user?.branchId;
    const primaryRole = req.user?.primaryRole;
    const { limit = 20, offset = 0 } = req.query;

    // Build where clause based on user role
    let where = {};

    if (primaryRole === "SUPER_ADMIN") {
      // SUPER_ADMIN sees all conversations
      where = {};
    } else if (primaryRole === "COMPANY_ADMIN") {
      // COMPANY_ADMIN sees conversations in their company
      where = { companyId };
    } else if (primaryRole === "BRANCH_MANAGER") {
      // BRANCH_MANAGER sees conversations in their branch
      where = { companyId, branchId };
    } else {
      // Regular users see only their own conversations
      where = { userId };
    }

    const conversations = await prisma.aiConversation.findMany({
      where,
      select: {
        id: true,
        title: true,
        messageCount: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: parseInt(limit),
      skip: parseInt(offset),
    });

    const total = await prisma.aiConversation.count({ where });

    logger.info("Conversations retrieved", {
      userId,
      primaryRole,
      count: conversations.length,
      total,
    });

    return res.status(200).json({
      success: true,
      data: {
        conversations,
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
      },
    });
  } catch (error) {
    logger.error("Get conversations error:", { error: error.message });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversations",
    });
  }
};

/**
 * GET /api/ai-chat/conversation/:conversationId
 * Get specific conversation with all messages
 * Authorization is handled by middleware (authorizeConversationAccess)
 */
export const getConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const authorizedConversation = req.authorizedConversation;

    if (!authorizedConversation) {
      return res.status(403).json({
        success: false,
        message: "Conversation not found or unauthorized",
      });
    }

    const conversation = await prisma.aiConversation.findUnique({
      where: { id: conversationId },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            role: true,
            content: true,
            tokens: true,
            createdAt: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    logger.info("Conversation retrieved", {
      conversationId,
      userId: req.user?.id,
      messageCount: conversation?.messages?.length,
    });

    return res.status(200).json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    logger.error("Get conversation error:", { error: error.message });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversation",
    });
  }
};

/**
 * DELETE /api/ai-chat/conversation/:conversationId
 * Delete a conversation
 * Authorization is handled by middleware (authorizeConversationAccess)
 */
export const deleteConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const authorizedConversation = req.authorizedConversation;

    if (!authorizedConversation) {
      return res.status(403).json({
        success: false,
        message: "Conversation not found or unauthorized",
      });
    }

    // Delete associated messages
    await prisma.aiMessage.deleteMany({
      where: { conversationId },
    });

    // Delete conversation
    await prisma.aiConversation.delete({
      where: { id: conversationId },
    });

    logger.info("Conversation deleted", {
      conversationId,
      userId: req.user?.id,
      userRole: req.user?.primaryRole,
    });

    return res.status(200).json({
      success: true,
      message: "Conversation deleted successfully",
    });
  } catch (error) {
    logger.error("Delete conversation error:", { error: error.message });

    return res.status(500).json({
      success: false,
      message: "Failed to delete conversation",
    });
  }
};

/**
 * POST /api/ai-chat/health
 * Check AI service health
 */
export const healthCheck = async (req, res) => {
  try {
    const health = await nvidiaService.healthCheck();

    return res.status(health.status === "healthy" ? 200 : 503).json({
      success: health.status === "healthy",
      data: health,
    });
  } catch (error) {
    logger.error("Health check error:", { error: error.message });

    return res.status(503).json({
      success: false,
      message: "AI service health check failed",
      error: error.message,
    });
  }
};

/**
 * POST /api/ai-chat/action
 * Execute an action from the AI response
 * Actions: schedule followup, update stage, create task, etc.
 */
export const executeAction = async (req, res) => {
  try {
    const { actionType, actionData } = req.body;
    const userId = req.user?.id;
    const companyId = req.user?.companyId;

    logger.info("Executing AI action", {
      actionType,
      userId,
      companyId,
    });

    switch (actionType) {
      case "SCHEDULE_FOLLOWUP":
        return await scheduleFollowup(res, userId, actionData, companyId);

      case "UPDATE_LEAD_STAGE":
        return await updateLeadStage(res, userId, actionData, companyId);

      case "CREATE_TASK":
        return await createTask(res, userId, actionData, companyId);

      case "SEND_EMAIL":
        return await sendEmail(res, userId, actionData, companyId);

      default:
        return res.status(400).json({
          success: false,
          message: "Unknown action type",
        });
    }
  } catch (error) {
    logger.error("Action execution error:", { error: error.message });

    return res.status(500).json({
      success: false,
      message: "Failed to execute action",
    });
  }
};

/**
 * Helper: Schedule followup
 * Authorization: User must be authorized for the lead (checked before this function)
 */
async function scheduleFollowup(res, userId, actionData, companyId) {
  const { leadId, scheduledAt, notes, assignedToId } = actionData;

  if (!leadId || !scheduledAt) {
    return res.status(400).json({
      success: false,
      message: "Missing required fields: leadId, scheduledAt",
    });
  }

  try {
    // Verify lead exists and is in user's company
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { id: true, companyId: true },
    });

    if (!lead || lead.companyId !== companyId) {
      return res.status(403).json({
        success: false,
        message: "Lead not found or not in your company",
      });
    }

    // Assign to user or specific person
    const finalAssigneeId = assignedToId || userId;

    const followup = await prisma.followup.create({
      data: {
        leadId,
        assignedToId: finalAssigneeId,
        scheduledAt: new Date(scheduledAt),
        notes: notes || "[Created by AI Chat]",
        status: "PENDING",
        companyId,
        createdById: userId,
      },
    });

    // Log action
    await prisma.aiActionLog.create({
      data: {
        userId,
        companyId,
        actionType: "SCHEDULE_FOLLOWUP",
        actionData: JSON.stringify(actionData),
        status: "COMPLETED",
        result: JSON.stringify({
          followupId: followup.id,
          leadId,
          scheduledAt,
        }),
      },
    });

    logger.info("Followup scheduled via AI", {
      followupId: followup.id,
      userId,
      leadId,
      userRole: req.user?.primaryRole,
    });

    return res.status(201).json({
      success: true,
      message: "Follow-up scheduled successfully",
      data: followup,
    });
  } catch (error) {
    // Log failed action
    await prisma.aiActionLog.create({
      data: {
        userId,
        companyId,
        actionType: "SCHEDULE_FOLLOWUP",
        actionData: JSON.stringify(actionData),
        status: "FAILED",
        error: error.message,
      },
    }).catch(() => {});

    logger.error("Schedule followup error:", {
      error: error.message,
      leadId,
      userId,
    });

    return res.status(500).json({
      success: false,
      message: "Failed to schedule follow-up",
      error: error.message,
    });
  }
}

/**
 * Helper: Update lead stage
 * Authorization: User must be authorized for the lead (checked before this function)
 */
async function updateLeadStage(res, userId, actionData, companyId) {
  const { leadId, newStageId } = actionData;

  if (!leadId || !newStageId) {
    return res.status(400).json({
      success: false,
      message: "Missing required fields: leadId, newStageId",
    });
  }

  try {
    // Verify stage exists
    const stage = await prisma.stage.findUnique({
      where: { id: newStageId },
      select: { id: true, name: true },
    });

    if (!stage) {
      return res.status(400).json({
        success: false,
        message: "Stage not found",
      });
    }

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { id: true, companyId: true, stageId: true },
    });

    if (!lead || lead.companyId !== companyId) {
      return res.status(403).json({
        success: false,
        message: "Lead not found or not in your company",
      });
    }

    const previousStageId = lead.stageId;

    const updatedLead = await prisma.lead.update({
      where: { id: leadId },
      data: {
        stageId: newStageId,
        stageChangedById: userId,
        stageChangedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        stageId: true,
        stage: {
          select: { id: true, name: true },
        },
      },
    });

    // Log stage history
    await prisma.pipelineHistory.create({
      data: {
        leadId,
        companyId,
        previousStageId,
        newStageId,
        changedById: userId,
        changedAt: new Date(),
      },
    });

    // Log action
    await prisma.aiActionLog.create({
      data: {
        userId,
        companyId,
        actionType: "UPDATE_LEAD_STAGE",
        actionData: JSON.stringify(actionData),
        status: "COMPLETED",
        result: JSON.stringify({
          leadId,
          previousStageId,
          newStageId,
          stageName: stage.name,
        }),
      },
    });

    logger.info("Lead stage updated via AI", {
      leadId,
      userId,
      previousStageId,
      newStageId,
      userRole: req.user?.primaryRole,
    });

    return res.status(200).json({
      success: true,
      message: "Lead stage updated successfully",
      data: updatedLead,
    });
  } catch (error) {
    // Log failed action
    await prisma.aiActionLog.create({
      data: {
        userId,
        companyId,
        actionType: "UPDATE_LEAD_STAGE",
        actionData: JSON.stringify(actionData),
        status: "FAILED",
        error: error.message,
      },
    }).catch(() => {});

    logger.error("Update lead stage error:", {
      error: error.message,
      leadId,
      userId,
    });

    return res.status(500).json({
      success: false,
      message: "Failed to update lead stage",
      error: error.message,
    });
  }
}

/**
 * Helper: Create task/note
 */
async function createTask(res, userId, actionData, companyId) {
  const { leadId, taskDescription, taskDate } = actionData;

  if (!leadId || !taskDescription) {
    return res.status(400).json({
      success: false,
      message: "Missing required fields: leadId, taskDescription",
    });
  }

  try {
    const task = await prisma.leadNote.create({
      data: {
        leadId,
        note: `[TASK] ${taskDescription}`,
        createdById: userId,
      },
    });

    logger.info("Task created via AI", { taskId: task.id, userId });

    return res.status(201).json({
      success: true,
      message: "Task created",
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create task",
      error: error.message,
    });
  }
}

/**
 * Helper: Send email
 */
async function sendEmail(res, userId, actionData, companyId) {
  const { leadId, subject, body } = actionData;

  if (!leadId || !subject || !body) {
    return res.status(400).json({
      success: false,
      message: "Missing required fields: leadId, subject, body",
    });
  }

  try {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { email: true },
    });

    if (!lead?.email) {
      return res.status(400).json({
        success: false,
        message: "Lead email not found",
      });
    }

    // Create communication log
    const commLog = await prisma.communicationLog.create({
      data: {
        leadId,
        communicationType: "EMAIL",
        content: body,
        subject: subject,
        status: "SENT",
        createdById: userId,
      },
    });

    // TODO: Integrate with email service (Nodemailer, SendGrid, etc.)

    logger.info("Email communication logged via AI", {
      commLogId: commLog.id,
      userId,
      leadId,
    });

    return res.status(201).json({
      success: true,
      message: "Email logged (actual send not implemented)",
      data: commLog,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to log email",
      error: error.message,
    });
  }
}
