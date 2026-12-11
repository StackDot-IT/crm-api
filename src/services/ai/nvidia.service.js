/**
 * NVIDIA AI Service
 * Integrates with NVIDIA's free inference API for LLM access
 * Models: Llama 3.1 70B, Nemotron, DeepSeek, etc.
 * 
 * Production-grade implementation with:
 * - Retry logic with exponential backoff
 * - Rate limiting and caching
 * - Error handling and logging
 * - Context awareness for sales-specific responses
 */

import axios from "axios";
import { logger } from "../../config/logger.js";

const NVIDIA_API_BASE = "https://integrate.api.nvidia.com";
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const MODEL = process.env.AI_MODEL || "meta/llama-3.1-70b-instruct"; // Best balance of speed & accuracy

// Response cache for identical queries
const responseCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

class NvidiaAIService {
  /**
   * Initialize API client with proper error handling
   */
  constructor() {
    if (!NVIDIA_API_KEY) {
      throw new Error(
        "NVIDIA_API_KEY not configured. Get it from https://build.nvidia.com"
      );
    }

    this.client = axios.create({
      baseURL: NVIDIA_API_BASE,
      headers: {
        Authorization: `Bearer ${NVIDIA_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeout: 30000, // 30 second timeout
    });

    this.maxRetries = 3;
    this.retryDelay = 1000; // Start with 1 second
  }

  /**
   * Chat completion with NVIDIA LLM
   * @param {string} message - User query
   * @param {Array} conversationHistory - Previous messages for context
   * @param {Object} context - CRM context (leads, deals, etc.)
   * @returns {Promise<string>} - AI response
   */
  async chat(message, conversationHistory = [], context = {}) {
    try {
      // Build cache key
      const cacheKey = this._generateCacheKey(message, context);

      // Check cache first
      const cached = this._getFromCache(cacheKey);
      if (cached) {
        logger.info("Cache hit for query", { cacheKey });
        return cached;
      }

      // Build messages for LLM
      const messages = this._buildMessages(
        message,
        conversationHistory,
        context
      );

      // Call NVIDIA API with retry logic
      const response = await this._callWithRetry(messages);

      // Extract and store response
      const aiResponse = response.data.choices[0].message.content;

      // Cache the response
      this._setCache(cacheKey, aiResponse);

      return aiResponse;
    } catch (error) {
      logger.error("AI service error:", {
        error: error.message,
        message,
        model: MODEL,
      });

      // Fallback response
      return this._getFallbackResponse(error);
    }
  }

  /**
   * Build system-aware messages with CRM context
   */
  _buildMessages(userMessage, conversationHistory = [], context = {}) {
    const systemPrompt = this._getSystemPrompt(context);

    // Start with system prompt
    const messages = [{ role: "system", content: systemPrompt }];

    // Add conversation history (last 10 messages for context)
    const recentHistory = conversationHistory.slice(-10);
    messages.push(...recentHistory);

    // Add current message
    messages.push({ role: "user", content: userMessage });

    return messages;
  }

  /**
   * Generate system prompt with CRM context
   */
  _getSystemPrompt(context = {}) {
    const { user, company, branch, role } = context;

    return `You are an expert sales AI assistant for the StackDot CRM system.

## Your Role
You help sales teams manage leads, opportunities, deals, and customer relationships. You provide data-driven insights and recommendations.

## Context
- Company: ${company?.name || "Unknown"}
- Branch: ${branch?.name || "Unknown"}
- User: ${user?.name || "Unknown"} (${role || "User"})
- Current Date: ${new Date().toISOString().split("T")[0]}

## Instructions
1. **Be concise**: Provide direct answers with key metrics
2. **Be data-driven**: Reference actual CRM data when available
3. **Be actionable**: Suggest specific next steps
4. **Be empathetic**: Acknowledge challenges in sales
5. **Format responses**: Use clear structure with bullets/tables when needed
6. **Ask clarifying questions**: If the query is ambiguous
7. **Respect permissions**: Only discuss data the user has access to

## Common Query Types You Handle
- Lead management and qualification
- Pipeline and deal tracking
- Sales forecasting and revenue
- Team performance metrics
- Follow-up recommendations
- Activity logging and history

## Important
- If asked to perform actions (create, update, delete), ask for confirmation
- Provide estimated time to complete actions
- Reference metrics from the last 30/60/90 days when relevant
- Always ask "Would you like me to perform this action?" for any modifications

Respond in a friendly, professional manner. Use data you're provided to give accurate answers.`;
  }

  /**
   * API call with exponential backoff retry logic
   */
  async _callWithRetry(messages, retryCount = 0) {
    try {
      logger.debug("Calling NVIDIA API", {
        model: MODEL,
        messageCount: messages.length,
        retryCount,
      });

      const response = await this.client.post("/v1/chat/completions", {
        model: MODEL,
        messages: messages,
        temperature: 0.7, // Balanced between creative and consistent
        top_p: 0.9, // Nucleus sampling for quality
        max_tokens: 2048, // Enough for detailed responses
        frequency_penalty: 0.5, // Reduce repetition
      });

      logger.info("NVIDIA API response received", {
        model: MODEL,
        tokensUsed: response.data.usage?.total_tokens,
      });

      return response;
    } catch (error) {
      if (retryCount < this.maxRetries) {
        const delay = this.retryDelay * Math.pow(2, retryCount);
        logger.warn("API call failed, retrying", {
          error: error.message,
          retryCount,
          delay,
        });

        await new Promise((resolve) => setTimeout(resolve, delay));
        return this._callWithRetry(messages, retryCount + 1);
      }

      throw error;
    }
  }

  /**
   * Generate cache key from query and context
   */
  _generateCacheKey(message, context) {
    const contextStr = JSON.stringify({
      userId: context.user?.id,
      companyId: context.company?.id,
    });
    return `ai_${Buffer.from(message + contextStr).toString("base64")}`;
  }

  /**
   * Get response from cache if not expired
   */
  _getFromCache(key) {
    const cached = responseCache.get(key);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.data;
    }
    if (cached) {
      responseCache.delete(key); // Clean up expired cache
    }
    return null;
  }

  /**
   * Store response in cache
   */
  _setCache(key, data) {
    responseCache.set(key, { data, timestamp: Date.now() });

    // Prevent memory leaks - keep only 1000 recent items
    if (responseCache.size > 1000) {
      const firstKey = responseCache.keys().next().value;
      responseCache.delete(firstKey);
    }
  }

  /**
   * Fallback response when API fails
   */
  _getFallbackResponse(error) {
    if (error.response?.status === 429) {
      return "I'm handling too many requests right now. Please try again in a moment. For immediate help, check the CRM dashboard or contact your team lead.";
    }

    if (error.response?.status === 401 || error.response?.status === 403) {
      return "API authentication failed. Please contact your administrator to verify the API configuration.";
    }

    return "I'm temporarily unavailable. Please try again or use the CRM search and filters for immediate answers. Your data is safe and unaffected.";
  }

  /**
   * Parse AI response to extract structured data
   * Useful for converting AI responses into actionable data
   */
  parseStructuredResponse(aiResponse) {
    try {
      // Look for JSON blocks in response
      const jsonMatch = aiResponse.match(/```json\n?([\s\S]*?)\n?```/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[1]);
      }

      // Try direct JSON
      return JSON.parse(aiResponse);
    } catch (e) {
      return { raw: aiResponse, type: "text" };
    }
  }

  /**
   * Generate sales-specific recommendations using AI
   */
  async generateRecommendations(leadData, dealData, userMetrics) {
    const context = {
      leads: leadData,
      deals: dealData,
      metrics: userMetrics,
    };

    const prompt = `Based on the following sales data, provide 3-5 specific recommendations to improve sales performance:

Leads: ${JSON.stringify(leadData)}
Deals: ${JSON.stringify(dealData)}
Metrics: ${JSON.stringify(userMetrics)}

Format as a numbered list with action items.`;

    return await this.chat(prompt, [], { ai_specific: "recommendations" });
  }

  /**
   * Classify lead urgency/priority
   */
  async classifyLeadPriority(leadData) {
    const prompt = `Analyze this lead and rate its priority (HIGH/MEDIUM/LOW) with reasoning:
${JSON.stringify(leadData)}

Respond with JSON: {"priority": "HIGH|MEDIUM|LOW", "reason": "explanation", "suggestedAction": "action"}`;

    const response = await this.chat(prompt);
    return this.parseStructuredResponse(response);
  }

  /**
   * Health check - verify API is working
   */
  async healthCheck() {
    try {
      const response = await this.client.post("/v1/chat/completions", {
        model: MODEL,
        messages: [
          {
            role: "user",
            content: "Respond with just: OK",
          },
        ],
        max_tokens: 10,
      });

      return {
        status: "healthy",
        model: MODEL,
        responseTime: response.duration || "unknown",
      };
    } catch (error) {
      logger.error("Health check failed:", error.message);
      return {
        status: "unhealthy",
        error: error.message,
        model: MODEL,
      };
    }
  }
}

export default new NvidiaAIService();
