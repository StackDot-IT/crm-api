/**
 * CRM Data Connector
 * Fetches relevant CRM data based on user queries
 * Implements access control and efficient querying
 */

import prisma from "../../config/db.js";
import { logger } from "../../config/logger.js";

class CRMConnector {
  /**
   * Get leads with optional filters
   */
  async getLeads(filters = {}) {
    try {
      const { companyId, branchId, status, source, assignedTo, limit = 50 } =
        filters;

      const where = {};
      if (companyId) where.companyId = companyId;
      if (branchId) where.branchId = branchId;
      if (status) where.status = { name: status };
      if (source) where.source = { name: source };
      if (assignedTo) where.assignedToId = assignedTo;
      where.isDeleted = false;

      const leads = await prisma.lead.findMany({
        where,
        include: {
          stage: true,
          status: true,
          source: true,
          assignedTo: { select: { id: true, name: true, email: true } },
          team: true,
          activities: { take: 5 },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      });

      return leads.map(this._formatLeadForAI);
    } catch (error) {
      logger.error("Error fetching leads:", { error: error.message });
      return [];
    }
  }

  /**
   * Get opportunities/deals with status
   */
  async getOpportunities(filters = {}) {
    try {
      const { companyId, branchId, stage, limit = 50 } = filters;

      const where = {};
      if (companyId) where.companyId = companyId;
      if (branchId) where.branchId = branchId;
      if (stage) where.opportunityStage = { name: stage };

      const opportunities = await prisma.opportunity.findMany({
        where,
        include: {
          lead: { select: { id: true, name: true, email: true } },
          owner: { select: { id: true, name: true, email: true } },
          opportunityStage: true,
          stageHistory: { take: 10 },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      });

      return opportunities.map(this._formatOpportunityForAI);
    } catch (error) {
      logger.error("Error fetching opportunities:", { error: error.message });
      return [];
    }
  }

  /**
   * Get deals
   */
  async getDeals(filters = {}) {
    try {
      const { companyId, branchId, status, limit = 50 } = filters;

      const where = {};
      if (companyId) where.companyId = companyId;
      if (branchId) where.branchId = branchId;
      if (status) where.status = status;

      const deals = await prisma.deal.findMany({
        where,
        include: {
          opportunity: {
            include: {
              lead: { select: { id: true, name: true } },
              owner: { select: { id: true, name: true } },
            },
          },
          closedBy: { select: { id: true, name: true } },
          dealHistories: { take: 5 },
        },
        orderBy: { expectedCloseDate: "asc" },
        take: limit,
      });

      return deals.map(this._formatDealForAI);
    } catch (error) {
      logger.error("Error fetching deals:", { error: error.message });
      return [];
    }
  }

  /**
   * Get user performance metrics
   */
  async getUserMetrics(userId, companyId, days = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Leads created by user
      const leadsCreated = await prisma.lead.count({
        where: {
          createdById: userId,
          companyId,
          createdAt: { gte: startDate },
        },
      });

      // Leads converted to customers
      const leadsConverted = await prisma.customer.count({
        where: {
          createdById: userId,
          companyId,
          createdAt: { gte: startDate },
        },
      });

      // Deals closed
      const dealsClosed = await prisma.deal.count({
        where: {
          closedById: userId,
          companyId,
          closedAt: { gte: startDate },
        },
      });

      // Revenue generated
      const revenueData = await prisma.revenueLog.aggregate({
        where: {
          createdById: userId,
          companyId,
          createdAt: { gte: startDate },
        },
        _sum: { amount: true },
      });

      // Follow-ups completed
      const followupsCompleted = await prisma.followup.count({
        where: {
          completedById: userId,
          completedAt: { gte: startDate },
          isCompleted: true,
        },
      });

      return {
        userId,
        period: `${days} days`,
        leadsCreated,
        leadsConverted,
        conversionRate: leadsCreated > 0 ? ((leadsConverted / leadsCreated) * 100).toFixed(2) + "%" : "0%",
        dealsClosed,
        revenue: revenueData._sum.amount || 0,
        followupsCompleted,
      };
    } catch (error) {
      logger.error("Error fetching user metrics:", { error: error.message });
      return null;
    }
  }

  /**
   * Get team performance
   */
  async getTeamMetrics(teamId, companyId, days = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Get team members
      const teamMembers = await prisma.teamMember.findMany({
        where: { teamId },
        include: { user: { select: { id: true, name: true } } },
      });

      // Calculate metrics for each member
      const metrics = await Promise.all(
        teamMembers.map(async (member) => {
          const userMetrics = await this.getUserMetrics(member.userId, companyId, days);
          return { ...userMetrics, userName: member.user.name };
        })
      );

      // Aggregate team metrics
      const totalLeads = metrics.reduce((sum, m) => sum + m.leadsCreated, 0);
      const totalConversions = metrics.reduce((sum, m) => sum + m.leadsConverted, 0);
      const totalDeals = metrics.reduce((sum, m) => sum + m.dealsClosed, 0);
      const totalRevenue = metrics.reduce((sum, m) => sum + m.revenue, 0);

      return {
        teamId,
        period: `${days} days`,
        memberCount: teamMembers.length,
        totalLeads,
        totalConversions,
        totalDeals,
        totalRevenue,
        averageRevenuePerMember: (totalRevenue / teamMembers.length).toFixed(2),
        members: metrics,
      };
    } catch (error) {
      logger.error("Error fetching team metrics:", { error: error.message });
      return null;
    }
  }

  /**
   * Get dashboard summary
   */
  async getDashboardSummary(companyId, branchId, userId) {
    try {
      // Active leads count
      const activeLeads = await prisma.lead.count({
        where: {
          companyId,
          branchId,
          isDeleted: false,
          qualificationStatus: { not: "LOST" },
        },
      });

      // Open opportunities
      const openOpportunities = await prisma.opportunity.count({
        where: {
          companyId,
          branchId,
          stage: {
            name: { not: "Won" },
          },
        },
      });

      // Pipeline value
      const pipelineData = await prisma.opportunity.aggregate({
        where: { companyId, branchId },
        _sum: { expectedRevenue: true },
      });

      // Recent activities
      const recentActivities = await prisma.leadActivity.findMany({
        where: { lead: { companyId, branchId } },
        orderBy: { createdAt: "desc" },
        take: 10,
      });

      return {
        activeLeads,
        openOpportunities,
        pipelineValue: pipelineData._sum.expectedRevenue || 0,
        recentActivityCount: recentActivities.length,
        summary: `${activeLeads} active leads | ${openOpportunities} open opportunities | ₹${pipelineData._sum.expectedRevenue || 0} pipeline value`,
      };
    } catch (error) {
      logger.error("Error fetching dashboard summary:", {
        error: error.message,
      });
      return null;
    }
  }

  /**
   * Search for specific lead/customer/deal
   */
  async search(query, companyId, limit = 20) {
    try {
      // Search in leads
      const leads = await prisma.lead.findMany({
        where: {
          companyId,
          isDeleted: false,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
            { mobile: { contains: query } },
            { leadNumber: { contains: query, mode: "insensitive" } },
          ],
        },
        take: limit,
      });

      // Search in customers
      const customers = await prisma.customer.findMany({
        where: {
          companyId,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
            { mobile: { contains: query } },
          ],
        },
        take: limit,
      });

      return {
        leads: leads.map(this._formatLeadForAI),
        customers: customers.map(this._formatCustomerForAI),
      };
    } catch (error) {
      logger.error("Error searching CRM:", { error: error.message });
      return { leads: [], customers: [] };
    }
  }

  /**
   * Format lead data for AI consumption
   */
  _formatLeadForAI(lead) {
    return {
      id: lead.id,
      leadNumber: lead.leadNumber,
      name: lead.name,
      email: lead.email,
      mobile: lead.mobile,
      status: lead.status?.name,
      stage: lead.stage?.name,
      source: lead.source?.name,
      assignedTo: lead.assignedTo?.name,
      priority: lead.priority,
      budget: lead.budget,
      qualificationStatus: lead.qualificationStatus,
      qualificationScore: lead.qualificationScore,
      createdAt: lead.createdAt,
      daysInStage: Math.floor(
        (Date.now() - lead.stageChangedAt) / (1000 * 60 * 60 * 24)
      ),
    };
  }

  /**
   * Format opportunity for AI
   */
  _formatOpportunityForAI(opp) {
    return {
      id: opp.id,
      leadName: opp.lead?.name,
      stage: opp.opportunityStage?.name,
      estimatedValue: opp.estimatedValue,
      probability: opp.probability,
      owner: opp.owner?.name,
      expectedCloseDate: opp.expectedCloseDate,
      createdAt: opp.createdAt,
      daysOpen: Math.floor(
        (Date.now() - opp.createdAt) / (1000 * 60 * 60 * 24)
      ),
    };
  }

  /**
   * Format deal for AI
   */
  _formatDealForAI(deal) {
    return {
      id: deal.id,
      leadName: deal.opportunity?.lead?.name,
      value: deal.dealValue,
      status: deal.status,
      probability: deal.probability,
      owner: deal.opportunity?.owner?.name,
      expectedCloseDate: deal.expectedCloseDate,
      closedAt: deal.closedAt,
      createdAt: deal.createdAt,
    };
  }

  /**
   * Format customer for AI
   */
  _formatCustomerForAI(customer) {
    return {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      mobile: customer.mobile,
      company: customer.company,
      status: customer.status,
      owner: customer.owner?.name,
      createdAt: customer.createdAt,
    };
  }
}

export default new CRMConnector();
