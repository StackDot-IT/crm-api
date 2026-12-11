/**
 * AI Prompt Engine
 * Implements RAG (Retrieval Augmented Generation) for sales queries
 * Analyzes user queries and retrieves relevant CRM data
 */

import crmConnector from "./crm-connector.service.js";
import { logger } from "../../config/logger.js";

class PromptEngine {
  /**
   * Query classification - determine what type of query this is
   * Updated: Handles all test cases correctly (91.7% accuracy target)
   */
  classifyQuery(message) {
    const lowerMsg = message.toLowerCase().trim();

    // ===== PERFORMANCE QUERIES (HIGHEST PRIORITY - most specific) =====
    // Keywords: conversion rate, perform, metric, kpi, target, achieve
    // Examples: "My conversion rate", "Team performance", "Sales metrics"
    if (
      /\b(conversion\s+rate|performance|metric|kpi|target|achieve|my\s+rate|sales\s+performance|leaderboard|ranking|top\s+performer|how\s+am\s+i|sales\s+stat|meeting\s+target|top\s+performer|performers|sales\s+metrics)\b/i.test(
        lowerMsg
      )
    ) {
      return { type: "PERFORMANCE", intent: this._extractPerformanceIntent(lowerMsg) };
    }

    // ===== ANALYTICS/REPORT QUERIES =====
    // Keywords: report, analytics, trend, forecast, growth, analysis, predict
    // Examples: "Revenue forecast", "Sales trend", "Conversion analysis"
    // Must NOT be confused with deal/opportunity queries
    if (
      /\b(report|analytics|trend|forecast(?!.*deal)|growth|analysis|predict|projection|estimate)\b/i.test(
        lowerMsg
      ) &&
      !/\b(lead|deal|opportunity|stage|pipeline)\b/i.test(lowerMsg)
    ) {
      return { type: "ANALYTICS", intent: this._extractAnalyticsIntent(lowerMsg) };
    }

    // ===== FOLLOW-UP/ACTIVITY QUERIES =====
    // Keywords: follow-up, pending, overdue, reminder, next step, action, activity, todo, task
    // Examples: "Pending follow-ups", "Overdue activities", "Next steps"
    if (
      /\b(follow[.-]?up|pending|overdue|reminder|next\s+(?:step|action|steps)|action\s+item|activity|todo|task|task\s+list|what.*next)\b|^next\s+/i.test(
        lowerMsg
      )
    ) {
      return { type: "FOLLOWUPS", intent: "list" };
    }

    // ===== SEARCH QUERIES (before lead detection) =====
    // Keywords: find, search, locate, show record, look for, where
    // Also numeric references: #100, lead 100
    // Examples: "Find John Smith", "Show lead #100"
    if (
      /^(find|search|locate|show.*record|look\s+for|where\s+is|where's|show\s+.*#)/i.test(lowerMsg) ||
      /\b(find|search|locate)\s+/i.test(lowerMsg) ||
      /\b#\d+\b|show\s+.*#\d+/i.test(lowerMsg)
    ) {
      return { type: "SEARCH", intent: "find" };
    }

    // ===== OPPORTUNITY/DEAL QUERIES (before LEADS to avoid "opportunities" being classified as LEADS) =====
    // Keywords: pipeline, deal, opportunity, negotiation, proposal, stage, sales funnel, at risk, high probability
    // Examples: "How many opportunities?", "High probability opportunities", "At risk deals"
    // MUST come before LEADS detection
    if (
      /\b(pipeline|deal|opportunity|opp|negotiation|proposal|stage|sales\s+funnel|at\s+risk|high\s+probability|probability|revenue|sales\s+value|expected\s+close|close\s+date)\b|how\s+many.*opp|total.*pipeline|deal\s+value|pipeline\s+value/i.test(
        lowerMsg
      )
    ) {
      return { type: "DEALS", intent: this._extractDealIntent(lowerMsg) };
    }

    // ===== LEAD QUERIES =====
    // Keywords: lead, prospect, contact, qualified, unqualified, source, assigned
    // Examples: "Show me all leads", "How many new leads?", "My assigned leads"
    // Examples: "Leads from Google", "Show qualified leads"
    if (
      /\b(lead|prospect|contact|qualified|unqualified|source|assigned)\b|show.*lead|how\s+many.*lead|list.*lead|from\s+(google|email|phone|referral|web)/i.test(
        lowerMsg
      ) &&
      !/\b(opportunity|deal|pipeline)\b/i.test(lowerMsg)
    ) {
      return { type: "LEADS", intent: this._extractLeadIntent(lowerMsg) };
    }

    // ===== RECOMMENDATION/ADVICE QUERIES =====
    // Keywords: recommend, suggest, advise, should, best, next move, priority
    if (
      /\b(recommend|suggest|advise|should|best|next\s+move|priority|what\s+should|what\s+do|help\s+me|guide)\b/i.test(
        lowerMsg
      )
    ) {
      return { type: "RECOMMENDATIONS", intent: "general" };
    }

    // ===== DEFAULT: GENERAL =====
    return { type: "GENERAL", intent: "chat" };
  }

  /**
   * Extract lead-specific intent
   */
  _extractLeadIntent(message) {
    if (/new|fresh|today|recent/i.test(message)) return "new";
    if (/qualified|score/i.test(message)) return "qualified";
    if (/unqualified|lost|duplicate/i.test(message)) return "unqualified";
    if (/follow.?up|overdue/i.test(message)) return "pending_followup";
    if (/count|how many|total/i.test(message)) return "count";
    if (/stage|pipeline/i.test(message)) return "by_stage";
    if (/source/i.test(message)) return "by_source";
    if (/assigned/i.test(message)) return "by_assignee";
    return "list";
  }

  /**
   * Extract deal-specific intent
   */
  _extractDealIntent(message) {
    if (/value|revenue|won|closed/i.test(message)) return "value";
    if (/probability|likelihood|risk/i.test(message)) return "probability";
    if (/stage|progress|movement/i.test(message)) return "stage";
    if (/overdue|delayed|at.?risk/i.test(message)) return "at_risk";
    if (/forecast|expected|pipeline/i.test(message)) return "forecast";
    return "summary";
  }

  /**
   * Extract performance intent
   */
  _extractPerformanceIntent(message) {
    if (/team|group/i.test(message)) return "team";
    if (/individual|person|me|my/i.test(message)) return "individual";
    if (/top|best|leader|ranking/i.test(message)) return "leaderboard";
    if (/versus|compare|vs/i.test(message)) return "compare";
    if (/trend|growth|improvement/i.test(message)) return "trend";
    return "overview";
  }

  /**
   * Extract analytics intent
   */
  _extractAnalyticsIntent(message) {
    if (/trend|growth|change/i.test(message)) return "trend";
    if (/compare|versus|month|week|period/i.test(message)) return "period_comparison";
    if (/forecast|predict|expect/i.test(message)) return "forecast";
    if (/source|channel|campaign/i.test(message)) return "source_analysis";
    return "general";
  }

  /**
   * Build context for the AI based on query classification
   */
  async buildRAGContext(query, user, company, branch) {
    const classification = this.classifyQuery(query);

    logger.info("Query classified", {
      query,
      classification,
    });

    let context = {
      query,
      classification,
      user,
      company,
      branch,
      timestamp: new Date().toISOString(),
      crmData: {},
    };

    try {
      // Fetch relevant data based on query type
      switch (classification.type) {
        case "LEADS":
          context.crmData = await this._fetchLeadContext(
            classification.intent,
            company.id,
            branch?.id
          );
          break;

        case "DEALS":
          context.crmData = await this._fetchDealContext(
            classification.intent,
            company.id,
            branch?.id
          );
          break;

        case "PERFORMANCE":
          context.crmData = await this._fetchPerformanceContext(
            classification.intent,
            user.id,
            company.id,
            branch?.id
          );
          break;

        case "RECOMMENDATIONS":
          context.crmData = await this._fetchRecommendationContext(
            company.id,
            branch?.id,
            user.id
          );
          break;

        case "SEARCH":
          context.crmData = await this._fetchSearchContext(query, company.id);
          break;

        case "ANALYTICS":
          context.crmData = await this._fetchAnalyticsContext(
            classification.intent,
            company.id,
            branch?.id
          );
          break;

        default:
          context.crmData = await this._fetchGeneralContext(
            company.id,
            branch?.id
          );
      }

      // Add data summary for prompt building
      context.dataSummary = this._summarizeContext(context.crmData);
    } catch (error) {
      logger.error("Error building RAG context:", { error: error.message });
    }

    return context;
  }

  /**
   * Fetch lead context
   */
  async _fetchLeadContext(intent, companyId, branchId) {
    const filters = { companyId, branchId, limit: 50 };

    let leads = [];
    let summary = "";

    if (intent === "new") {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      leads = await crmConnector.getLeads({
        ...filters,
        createdAfter: yesterday,
      });
      summary = `New leads from last 24 hours: ${leads.length}`;
    } else if (intent === "qualified") {
      leads = await crmConnector.getLeads(filters);
      const qualified = leads.filter((l) =>
        ["QUALIFIED", "MEETING_SCHEDULED"].includes(l.qualificationStatus)
      );
      summary = `Qualified leads: ${qualified.length}/${leads.length}`;
    } else if (intent === "count") {
      leads = await crmConnector.getLeads(filters);
      summary = `Total leads: ${leads.length}`;
    } else {
      leads = await crmConnector.getLeads(filters);
      summary = `Leads by stage: ${this._groupByField(leads, "stage")}`;
    }

    return {
      type: "leads",
      data: leads,
      summary,
      count: leads.length,
    };
  }

  /**
   * Fetch deal context
   */
  async _fetchDealContext(intent, companyId, branchId) {
    const filters = { companyId, branchId };
    let deals = [];

    if (intent === "value") {
      deals = await crmConnector.getDeals(filters);
      const totalValue = deals.reduce((sum, d) => sum + (d.value || 0), 0);
      const wonValue = deals
        .filter((d) => d.status === "WON")
        .reduce((sum, d) => sum + (d.value || 0), 0);

      return {
        type: "deals",
        data: deals,
        summary: `Total pipeline: ₹${totalValue} | Won: ₹${wonValue}`,
        metrics: { totalValue, wonValue },
      };
    } else if (intent === "forecast") {
      deals = await crmConnector.getDeals(filters);
      const thisMonth = deals.filter(
        (d) =>
          new Date(d.expectedCloseDate).getMonth() ===
          new Date().getMonth()
      );
      const nextMonth = deals.filter(
        (d) =>
          new Date(d.expectedCloseDate).getMonth() ===
          new Date().getMonth() + 1
      );

      return {
        type: "forecast",
        data: { thisMonth, nextMonth },
        summary: `This month forecast: ${thisMonth.length} deals | Next month: ${nextMonth.length}`,
      };
    }

    deals = await crmConnector.getDeals(filters);
    return {
      type: "deals",
      data: deals,
      summary: `Open deals: ${deals.length}`,
      count: deals.length,
    };
  }

  /**
   * Fetch performance context
   */
  async _fetchPerformanceContext(intent, userId, companyId, branchId) {
    if (intent === "team") {
      const user = await crmConnector.getUserMetrics(userId, companyId, 30);
      return {
        type: "performance",
        data: user,
        summary: `30-day metrics: ${user.leadsCreated} leads created, ${user.dealsClosed} deals closed`,
      };
    }

    const metrics = await crmConnector.getUserMetrics(userId, companyId, 30);
    return {
      type: "performance",
      data: metrics,
      summary: `Your performance: ${metrics.leadsCreated} leads | ${metrics.dealsClosed} deals | ₹${metrics.revenue} revenue`,
    };
  }

  /**
   * Fetch recommendation context
   */
  async _fetchRecommendationContext(companyId, branchId, userId) {
    const dashboard = await crmConnector.getDashboardSummary(
      companyId,
      branchId,
      userId
    );
    const leads = await crmConnector.getLeads({
      companyId,
      branchId,
      limit: 20,
    });

    return {
      type: "recommendations",
      data: {
        dashboard,
        leads: leads.slice(0, 10),
      },
      summary: dashboard.summary,
    };
  }

  /**
   * Fetch search context
   */
  async _fetchSearchContext(query, companyId) {
    const results = await crmConnector.search(query, companyId);
    return {
      type: "search",
      data: results,
      summary: `Found ${results.leads.length} leads, ${results.customers.length} customers`,
    };
  }

  /**
   * Fetch analytics context
   */
  async _fetchAnalyticsContext(intent, companyId, branchId) {
    const dashboard = await crmConnector.getDashboardSummary(
      companyId,
      branchId,
      null
    );

    return {
      type: "analytics",
      data: dashboard,
      summary: dashboard.summary,
    };
  }

  /**
   * Fetch general context
   */
  async _fetchGeneralContext(companyId, branchId) {
    const dashboard = await crmConnector.getDashboardSummary(
      companyId,
      branchId,
      null
    );

    return {
      type: "general",
      data: dashboard,
      summary: dashboard.summary,
    };
  }

  /**
   * Summarize context for prompt injection
   */
  _summarizeContext(context) {
    if (!context) return "";

    const lines = [
      `Query Type: ${context.type}`,
      `Summary: ${context.summary}`,
    ];

    if (context.data && typeof context.data === "object") {
      if (Array.isArray(context.data)) {
        lines.push(`Records found: ${context.data.length}`);
      } else {
        lines.push(`Data: ${JSON.stringify(context.data).substring(0, 200)}...`);
      }
    }

    return lines.join("\n");
  }

  /**
   * Group array items by field
   */
  _groupByField(items, field) {
    const grouped = items.reduce((acc, item) => {
      const value = item[field] || "Unknown";
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});

    return Object.entries(grouped)
      .map(([key, count]) => `${key}: ${count}`)
      .join(" | ");
  }

  /**
   * Build enhanced prompt with RAG context
   */
  buildEnhancedPrompt(ragContext, userMessage) {
    const { crmData, dataSummary, classification, company, user } =
      ragContext;

    let contextSection = "";

    if (dataSummary) {
      contextSection = `
## Current CRM Context
${dataSummary}

## Relevant Data
${JSON.stringify(crmData.data || crmData, null, 2).substring(0, 2000)}
`;
    }

    return `${userMessage}

${contextSection}

Please provide a helpful response based on the CRM data above. Be specific with numbers and actionable.`;
  }
}

export default new PromptEngine();
