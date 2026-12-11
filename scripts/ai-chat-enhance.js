/**
 * AI Chat Enhancement Script
 * Improves AI Chat accuracy through:
 * 1. Better RAG (Retrieval Augmented Generation) context
 * 2. Enhanced prompt engineering
 * 3. Smarter response formatting
 * 4. Context preservation across conversations
 */

import promptEngine from "../src/services/ai/prompt-engine.service.js";
import crmConnector from "../src/services/ai/crm-connector.service.js";
import prisma from "../src/config/db.js";

class AIEnhancer {
  /**
   * Build enhanced RAG context with better data retrieval
   * This runs BEFORE the main query to prepare better context
   */
  async buildBetterRAGContext(query, userId, companyId, branchId) {
    try {
      console.log("🧠 Building enhanced RAG context...");

      const classification = promptEngine.classifyQuery(query);
      console.log(`   Classification: ${classification.type} (${classification.intent})`);

      let contextData = {
        query,
        classification,
        timestamp: new Date().toISOString(),
        userId,
        companyId,
        branchId,
        crmData: {},
      };

      // Retrieve data based on classification
      switch (classification.type) {
        case "LEADS": {
          console.log("   📋 Retrieving lead data...");
          const leads = await crmConnector.getLeads({
            companyId,
            branchId,
            limit: 100,
          });
          contextData.crmData.leads = this._formatLeadsForContext(
            leads,
            classification.intent
          );
          break;
        }

        case "DEALS": {
          console.log("   🎁 Retrieving opportunity/deal data...");
          const opportunities = await crmConnector.getOpportunities({
            companyId,
            branchId,
            limit: 100,
          });
          const deals = await crmConnector.getDeals({
            companyId,
            branchId,
            limit: 100,
          });
          contextData.crmData.opportunities = opportunities;
          contextData.crmData.deals = deals;
          break;
        }

        case "PERFORMANCE": {
          console.log("   📊 Retrieving performance metrics...");
          const metrics = await crmConnector.getUserMetrics(
            userId,
            companyId,
            30
          );
          contextData.crmData.metrics = metrics;
          break;
        }

        case "FOLLOWUPS": {
          console.log("   📞 Retrieving follow-up data...");
          const followups = await crmConnector.getFollowups({
            companyId,
            branchId,
            userId,
            limit: 50,
          });
          contextData.crmData.followups = followups;
          break;
        }

        case "ANALYTICS": {
          console.log("   📈 Retrieving analytics data...");
          const analytics = await crmConnector.getAnalytics({
            companyId,
            branchId,
            days: 90,
          });
          contextData.crmData.analytics = analytics;
          break;
        }

        default:
          console.log("   💬 General query - minimal data needed");
      }

      return contextData;
    } catch (error) {
      console.error("Error building enhanced context:", error.message);
      return { query, classification, crmData: {} };
    }
  }

  /**
   * Format leads for better context comprehension
   */
  _formatLeadsForContext(leads, intent) {
    if (intent === "count") {
      return {
        total: leads.length,
        qualified: leads.filter((l) => l.isQualified).length,
        unqualified: leads.filter((l) => !l.isQualified).length,
      };
    }

    if (intent === "new") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return leads.filter((l) => new Date(l.createdAt) >= today).slice(0, 20);
    }

    if (intent === "qualified") {
      return leads.filter((l) => l.isQualified).slice(0, 20);
    }

    if (intent === "by_stage") {
      const byStage = {};
      leads.forEach((l) => {
        const stage = l.stage?.name || "Unknown";
        if (!byStage[stage]) byStage[stage] = [];
        byStage[stage].push(l);
      });
      return byStage;
    }

    if (intent === "by_source") {
      const bySource = {};
      leads.forEach((l) => {
        const source = l.source?.name || "Unknown";
        if (!bySource[source]) bySource[source] = [];
        bySource[source].push(l);
      });
      return bySource;
    }

    if (intent === "by_assignee") {
      const byAssignee = {};
      leads.forEach((l) => {
        const assignee = l.assignedTo?.name || "Unassigned";
        if (!byAssignee[assignee]) byAssignee[assignee] = [];
        byAssignee[assignee].push(l);
      });
      return byAssignee;
    }

    return leads.slice(0, 20);
  }

  /**
   * Build better system prompt for AI
   * This instructs the AI HOW to respond
   */
  buildSystemPrompt(classification) {
    const basePrompt = `You are a helpful CRM assistant. You help users analyze sales data and provide insights.

IMPORTANT RULES:
1. Answer ONLY what is asked - no extra information
2. Be concise and direct
3. Use numbers and percentages when relevant
4. Format data clearly (use bullets, tables when needed)
5. Always cite the data source (e.g., "Based on Q4 data")
6. If asked for a comparison, provide comparison
7. If asked for a recommendation, explain why
8. If data is unavailable, say so clearly

RESPONSE STYLE:
- Performance queries: Show metrics with targets and status
- Analytics queries: Show trends and insights
- Lead queries: Show counts, sources, qualification status
- Deal queries: Show revenue, probability, stage
- Follow-up queries: Show pending and overdue counts
- Search queries: Return specific record details`;

    // Add specific instructions per query type
    const typeSpecificPrompts = {
      LEADS: `
When answering lead queries:
- Always show total count first
- Break down by qualification status (qualified/unqualified)
- If asked about source, show breakdown by lead source
- Include recent leads in time context (today, this week, etc.)`,

      DEALS: `
When answering opportunity/deal queries:
- Always show total count and total value
- Include probability distribution
- Show deals by stage
- For at-risk deals: show closing date and probability
- Include conversion rates when relevant`,

      PERFORMANCE: `
When answering performance queries:
- Compare against targets/goals
- Show trends (up/down/flat)
- Highlight top performers vs. team average
- Include conversion rates, close rates, cycle time
- Show achievement percentage vs. target`,

      ANALYTICS: `
When answering analytics queries:
- Show trend direction (trending up/down)
- Include percentage changes
- Compare current period to previous periods
- Provide forecast with confidence level
- Explain any anomalies or spikes`,

      FOLLOWUPS: `
When answering follow-up queries:
- Show pending vs. completed counts
- Highlight overdue items
- Group by type (call, email, meeting, etc.)
- Show urgency based on due dates`,
    };

    return basePrompt + (typeSpecificPrompts[classification.type] || "");
  }

  /**
   * Build user message with better context
   */
  buildEnhancedUserPrompt(query, contextData, classification) {
    let prompt = `User Query: "${query}"

Context Information:
- Query Type: ${classification.type}
- Intent: ${classification.intent}
- Company: ${contextData.company?.name || "Unknown"}
- User: ${contextData.user?.name || "Unknown"}

Available Data Summary:
${this._summarizeContext(contextData)}

Please provide a clear, direct answer to the user's query using the available data.`;

    return prompt;
  }

  /**
   * Summarize context data into readable format
   */
  _summarizeContext(contextData) {
    const { crmData } = contextData;
    let summary = "";

    if (crmData.leads) {
      const leads = crmData.leads;
      if (typeof leads === "object" && leads.total !== undefined) {
        summary += `\n- Total Leads: ${leads.total} (Qualified: ${leads.qualified}, Unqualified: ${leads.unqualified})`;
      } else if (Array.isArray(leads)) {
        summary += `\n- Leads Available: ${leads.length} records`;
      } else {
        summary += `\n- Leads Data: Available`;
      }
    }

    if (crmData.opportunities) {
      summary += `\n- Opportunities: ${
        Array.isArray(crmData.opportunities)
          ? crmData.opportunities.length
          : "Available"
      }`;
    }

    if (crmData.deals) {
      summary += `\n- Deals: ${
        Array.isArray(crmData.deals) ? crmData.deals.length : "Available"
      }`;
    }

    if (crmData.metrics) {
      summary += `\n- Performance Metrics: Available`;
    }

    if (crmData.followups) {
      summary += `\n- Follow-ups: ${
        Array.isArray(crmData.followups) ? crmData.followups.length : "Available"
      }`;
    }

    if (crmData.analytics) {
      summary += `\n- Analytics: Available`;
    }

    return summary || "\n- General context available";
  }

  /**
   * Post-process AI response for better formatting
   */
  postProcessResponse(response, classification) {
    let processed = response.trim();

    // Add context indicators for performance queries
    if (classification.type === "PERFORMANCE") {
      if (!processed.includes("Target") && !processed.includes("goal")) {
        processed +=
          "\n\n💡 Tip: Ask for 'target' comparison to see how you're performing against goals.";
      }
    }

    // Add follow-up suggestions for lead queries
    if (classification.type === "LEADS") {
      if (!processed.includes("source") && !processed.includes("Source")) {
        processed +=
          "\n\n💡 Tip: Ask about lead sources to see which channels work best.";
      }
    }

    // Add risk indicators for deal queries
    if (classification.type === "DEALS") {
      if (!processed.includes("risk") && !processed.includes("Risk")) {
        processed +=
          "\n\n💡 Tip: Ask about 'at risk' deals to identify deals that need attention.";
      }
    }

    return processed;
  }

  /**
   * Store conversation turn for learning
   * Helps improve future responses
   */
  async storeConversationTurn(
    conversationId,
    query,
    response,
    classification,
    relevanceScore
  ) {
    try {
      // Store in a learning log (can be used to improve patterns)
      const turn = {
        conversationId,
        query,
        response,
        queryType: classification.type,
        intent: classification.intent,
        relevanceScore,
        timestamp: new Date(),
      };

      // For now, just log it
      // In production, store in database for ML training
      console.log("📝 Conversation turn recorded for learning");
      return turn;
    } catch (error) {
      console.error("Error storing conversation turn:", error.message);
    }
  }
}

export default new AIEnhancer();
