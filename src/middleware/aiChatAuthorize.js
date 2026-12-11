/**
 * AI Chat Authorization Middleware
 * Implements role-based access control for AI Chat features
 * 
 * Rules:
 * - SUPER_ADMIN: Unrestricted access to all data and conversations company-wide
 * - COMPANY_ADMIN: Can see conversations for their company only
 * - BRANCH_MANAGER: Can see conversations for their branch only
 * - SALES_EXECUTIVE/EMPLOYEE: Can see only their own conversations and assigned leads
 */

import { ForbiddenError } from "../utils/AppError.js";
import prisma from "../config/db.js";

/**
 * Middleware to check if user can access AI Chat feature
 * Required permission: AI_CHAT module with canView action
 */
export const checkAiChatAccess = (req, res, next) => {
  try {
    if (!req.user) {
      return next(new ForbiddenError("No user context"));
    }

    // Check AI_CHAT module permission
    const aiChatPerms = req.user.permissions?.["AI_CHAT"];

    // Allow if:
    // 1. User is SUPER_ADMIN or COMPANY_ADMIN
    // 2. User has explicit AI_CHAT view permission
    const isSuperAdmin = req.user.primaryRole === "SUPER_ADMIN";
    const isCompanyAdmin = req.user.primaryRole === "COMPANY_ADMIN";
    const hasAiChatPermission = aiChatPerms?.canView;

    if (!isSuperAdmin && !isCompanyAdmin && !hasAiChatPermission) {
      return next(
        new ForbiddenError(
          "You don't have permission to access AI Chat. Contact your administrator."
        )
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware to check if user can view/manage a specific conversation
 * GET /api/ai-chat/conversation/:conversationId
 * DELETE /api/ai-chat/conversation/:conversationId
 */
export const authorizeConversationAccess = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user?.id;
    const companyId = req.user?.companyId;
    const branchId = req.user?.branchId;
    const primaryRole = req.user?.primaryRole;

    // Find the conversation
    const conversation = await prisma.aiConversation.findUnique({
      where: { id: conversationId },
      select: {
        id: true,
        userId: true,
        companyId: true,
        branchId: true,
      },
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    // Authorization rules (in order of precedence):
    // 1. SUPER_ADMIN: Can access any conversation anywhere
    if (primaryRole === "SUPER_ADMIN") {
      req.authorizedConversation = conversation;
      return next();
    }

    // 2. COMPANY_ADMIN: Can access conversations in their company
    if (primaryRole === "COMPANY_ADMIN" && conversation.companyId === companyId) {
      req.authorizedConversation = conversation;
      return next();
    }

    // 3. BRANCH_MANAGER: Can access conversations in their branch
    if (
      primaryRole === "BRANCH_MANAGER" &&
      conversation.companyId === companyId &&
      conversation.branchId === branchId
    ) {
      req.authorizedConversation = conversation;
      return next();
    }

    // 4. Regular user: Can only access their own conversations
    if (conversation.userId === userId) {
      req.authorizedConversation = conversation;
      return next();
    }

    // Authorization failed
    return res.status(403).json({
      success: false,
      message: "You don't have permission to access this conversation",
      code: "CONVERSATION_ACCESS_DENIED",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware to check authorization for lead-related AI actions
 * Used for: SCHEDULE_FOLLOWUP, UPDATE_LEAD_STAGE, CREATE_TASK, SEND_EMAIL
 */
export const authorizeLeadAction = async (req, res, next) => {
  try {
    const { actionData } = req.body;
    const { leadId } = actionData || {};
    const userId = req.user?.id;
    const companyId = req.user?.companyId;
    const branchId = req.user?.branchId;
    const primaryRole = req.user?.primaryRole;

    if (!leadId) {
      return next(new ForbiddenError("Lead ID is required for this action"));
    }

    // Find the lead
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        companyId: true,
        branchId: true,
        assignedToId: true,
      },
    });

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    // Authorization rules:
    // 1. SUPER_ADMIN: Can perform action on any lead
    if (primaryRole === "SUPER_ADMIN") {
      req.authorizedLead = lead;
      return next();
    }

    // 2. Lead must be in user's company
    if (lead.companyId !== companyId) {
      return res.status(403).json({
        success: false,
        message: "Lead is not in your company",
        code: "LEAD_NOT_IN_COMPANY",
      });
    }

    // 3. COMPANY_ADMIN: Can perform action on any lead in their company
    if (primaryRole === "COMPANY_ADMIN") {
      req.authorizedLead = lead;
      return next();
    }

    // 4. BRANCH_MANAGER: Can perform action on leads in their branch
    if (primaryRole === "BRANCH_MANAGER" && lead.branchId === branchId) {
      req.authorizedLead = lead;
      return next();
    }

    // 5. Regular user: Can only perform actions on leads assigned to them
    if (lead.assignedToId === userId) {
      req.authorizedLead = lead;
      return next();
    }

    // Authorization failed
    return res.status(403).json({
      success: false,
      message:
        "You don't have permission to perform this action on this lead",
      code: "LEAD_ACTION_DENIED",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Filter conversations based on user role
 * Used in getConversations to only show conversations user is authorized to see
 */
export const buildConversationWhereClause = (user) => {
  const { id: userId, companyId, branchId, primaryRole } = user;

  // SUPER_ADMIN: See all conversations
  if (primaryRole === "SUPER_ADMIN") {
    return {};
  }

  // COMPANY_ADMIN: See all conversations in their company
  if (primaryRole === "COMPANY_ADMIN") {
    return {
      companyId,
    };
  }

  // BRANCH_MANAGER: See conversations in their branch
  if (primaryRole === "BRANCH_MANAGER") {
    return {
      companyId,
      branchId,
    };
  }

  // Regular user: See only their own conversations
  return {
    userId,
  };
};

/**
 * Filter RAG context based on user's data access level
 * Prevents employees from seeing other users' sensitive data
 */
export const filterRAGContextByRole = (ragContext, user) => {
  const { id: userId, primaryRole } = user;

  // If context includes lead/deal/customer data, filter based on role
  if (ragContext?.leads) {
    // For non-admins, only include leads assigned to them or in their data
    if (
      primaryRole !== "SUPER_ADMIN" &&
      primaryRole !== "COMPANY_ADMIN" &&
      primaryRole !== "BRANCH_MANAGER"
    ) {
      ragContext.leads = ragContext.leads.filter(
        (lead) => lead.assignedToId === userId || lead.createdById === userId
      );
    }
  }

  if (ragContext?.deals) {
    if (
      primaryRole !== "SUPER_ADMIN" &&
      primaryRole !== "COMPANY_ADMIN" &&
      primaryRole !== "BRANCH_MANAGER"
    ) {
      ragContext.deals = ragContext.deals.filter(
        (deal) =>
          deal.ownerId === userId || deal.createdById === userId
      );
    }
  }

  if (ragContext?.opportunities) {
    if (
      primaryRole !== "SUPER_ADMIN" &&
      primaryRole !== "COMPANY_ADMIN" &&
      primaryRole !== "BRANCH_MANAGER"
    ) {
      ragContext.opportunities = ragContext.opportunities.filter(
        (opp) => opp.ownerId === userId || opp.createdById === userId
      );
    }
  }

  return ragContext;
};

/**
 * Check if user can view CRM metrics in AI Chat
 * Super Admin and managers can see company/branch wide metrics
 * Regular users see only their own metrics
 */
export const authorizeMetricsAccess = (req, res, next) => {
  try {
    const { primaryRole } = req.user;

    // All users can view metrics based on their role level
    if (
      primaryRole === "SUPER_ADMIN" ||
      primaryRole === "COMPANY_ADMIN" ||
      primaryRole === "BRANCH_MANAGER"
    ) {
      req.metricsScope = "COMPANY"; // or BRANCH for branch managers
    } else {
      req.metricsScope = "PERSONAL"; // Only personal metrics
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Audit log for AI Chat actions (track who did what)
 */
export const logAiChatAction = async (req, res, next) => {
  try {
    // Capture request details for logging
    req.aiChatAuditData = {
      userId: req.user?.id,
      companyId: req.user?.companyId,
      action: req.method + " " + req.path,
      timestamp: new Date(),
      userRole: req.user?.primaryRole,
    };

    next();
  } catch (error) {
    next(error);
  }
};
