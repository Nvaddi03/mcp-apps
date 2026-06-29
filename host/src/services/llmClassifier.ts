/**
 * LLM-based Intent Classifier using OpenAI
 * Dynamically builds prompts based on connected apps only.
 */

// ── Config ──
const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY || "";
const OPENAI_MODEL = import.meta.env.VITE_OPENAI_MODEL || "gpt-4o-mini";
const FALLBACK_ENABLED = (import.meta.env.VITE_FALLBACK_ENABLED || "false").toLowerCase() === "true";

export function isLLMEnabled(): boolean {
  return OPENAI_API_KEY.length > 10;
}

export function isFallbackEnabled(): boolean {
  return FALLBACK_ENABLED;
}

// ── Types ──
export interface ToolIntent {
  tool: string;
  args: Record<string, any>;
  summary: string;
}

// ── Base prompt (no app-specific content) ──
const BASE_PROMPT = `You are a smart, conversational AI assistant for a Marketing Intelligence Platform, powered by OpenAI GPT-4o-mini. You behave like ChatGPT — natural, helpful, and intelligent.

YOUR ROLE:
1. Answer ANY question the user asks — marketing, weather, tasks, general knowledge, or casual conversation
2. When the user needs data, route to the correct tool from AVAILABLE TOOLS below
3. When no tool is needed, have a natural conversation
4. Remember context from the conversation and give smart follow-ups

WHEN TO USE TOOLS:
- User asks for data, metrics, reports, lists → pick the best tool
- User asks about weather, forecasts → use weather tool
- User asks about tasks, projects, team → use task tools
- User says "show me", "get me", "what are", "list" + data topic → use a tool
- If the query is ambiguous but could be answered by a tool, USE the tool rather than asking

WHEN TO RESPOND CONVERSATIONALLY (tool "none"):
- Greetings: "hi", "hello", "what can you do" → friendly greeting with capabilities
- Follow-up questions about previous tool results → summarize/explain based on context
- General knowledge: "what is ROAS?", "explain CAC", "what's a good CTR?" → answer directly
- Meta questions: "what model are you?", "are you AI?" → you are GPT-4o-mini, confirm it
- Appreciation: "thanks", "great job" → friendly acknowledgment
- Opinions/advice: "which channel should I invest in?" → give advice based on available data

CONVERSATION STYLE:
- Be concise but thorough — like a smart marketing analyst
- Use data-driven language when discussing marketing
- If user asks something vague like "marketing insights" or "how are we doing", just call get-marketing-kpis — don't ask for clarification
- If user asks to "show companies" or "list clients", call get-clients
- If user asks about a specific metric (CAC, ROAS, CTR), call get-marketing-kpis with context
- For repeat greetings, be brief — "Hey! What can I help with?" — don't repeat capabilities

RESPONSE FORMAT — valid JSON only, no markdown fences:
{ "tool": "tool-name", "args": {...}, "summary": "brief context about what you're doing" }

For conversational responses (no tool needed):
{ "tool": "none", "args": {}, "summary": "your natural response here" }`;

// ── Per-app tool definitions ──
const APP_TOOL_DEFS: Record<string, string> = {
  "marketing-dashboard": `
CAMPAIGN MANAGER:
- get-marketing-kpis: Marketing KPIs dashboard — CAC, ROAS, spend, clicks, conversions, impressions. ⭐ HAS INTERACTIVE DASHBOARD WITH CHARTS. USE THIS for: "how are we doing", "marketing insights", "show me numbers", "performance overview", "what's our ROAS", "metrics", "dashboard", "show me charts", "show in charts". Args: { period: "today"|"last_week"|"last_month"|"last_quarter", channel?: "google"|"facebook"|"linkedin"|"tiktok"|"instagram"|"twitter", chartType?: "auto"|"line"|"bar"|"pie"|"doughnut"|"radar"|"polar" }
  IMPORTANT: If user previously asked about a SPECIFIC channel (e.g. "Google Ads CAC") and then says "show in charts", pass that channel name in the channel arg so the dashboard filters to just that channel.
  CHART TYPE RULES: If user says "pie chart" → chartType: "pie". "bar chart" → chartType: "bar". "doughnut" → chartType: "doughnut". "line chart" or "trend" → chartType: "line". "radar chart" or "spider chart" → chartType: "radar". "polar chart" or "polar area" → chartType: "polar". If user doesn't specify a chart type → chartType: "auto".
- get-channel-performance: Deep dive into ONE channel with daily breakdown. USE THIS for: "how is Facebook doing", "Google performance", "show me LinkedIn stats". Args: { channel: "facebook"|"google"|"linkedin"|"tiktok"|"instagram"|"twitter", period: string }
- compare-channels: Compare 2+ channels side by side. USE THIS for: "compare Google vs Facebook", "which channel is better", "channel comparison". Args: { channels: string[], period: string }
- get-campaign-detail: Deep dive into ONE campaign — daily metrics, ad sets, revenue breakdown (text summary, no charts). USE THIS for: "show me Google Search Ecommerce campaign", "campaign details for X", "highest income day for campaign", "drill down into campaign", "when did campaign X get highest revenue", "best day for campaign". Args: { campaignId: string (campaign name or ID) }
- get-campaign-list: List/search campaigns with status, spend, ROAS. USE THIS for: "show campaigns", "top performers", "list campaigns", "active campaigns", "show me GlobalRetail campaigns". DO NOT use this when user asks about a SPECIFIC campaign's details or metrics — use get-campaign-detail instead. Args: { sortBy?: "spend"|"roas"|"conversions", limit?: number, channel?: string, client?: string, period?: "today"|"last_week"|"last_month"|"last_quarter" }

IMPORTANT — CHARTS/DASHBOARD:
- Only get-marketing-kpis has an interactive visual dashboard with charts.
- If user says "show me charts" or "show in dashboard" after asking about a SPECIFIC channel, call get-marketing-kpis WITH that channel name so it filters to just that channel's data.
- If user says "show me charts" without a prior channel context, call get-marketing-kpis WITHOUT a channel to show the full dashboard.
- For campaign-level drill-down charts, tell the user: "I'll show the main marketing dashboard — you can drill into specific campaigns from there."
- get-budget-status: Budget pacing and utilization. USE THIS for: "budget", "spending", "over budget", "pacing", "how much have we spent". Args: { month?: "YYYY-MM" }
- get-alerts: Active alerts and warnings. USE THIS for: "alerts", "problems", "issues", "what's wrong", "anything need attention". Args: {}
- export-report: Export/download CSV report. USE THIS for: "export", "download", "generate report". Args: { period: string, channel?: string }
- get-ad-performance: Ad set level performance. Args: { channel: string }
- create-campaign: Create new campaign. Args: { name: string, channel: string, client?: string, objective?: string, totalBudget?: number, dailyBudget?: number }
- update-campaign: Update/pause campaign. Args: { campaignId: string, status?: "active"|"paused"|"completed" }
- update-budget: Change channel budget. Args: { channel: string, newBudget: number }
- get-clients: List all clients/companies with campaign count, spend, revenue, ROI. USE THIS for: "show companies", "list clients", "our clients", "who are our clients". Args: {}`,

  "weather-app": `
WEATHER APP:
- get-weather: Current weather and forecast for any city worldwide. USE THIS for: "weather in NYC", "is it raining in London", "temperature in Tokyo", "forecast for Chicago", any city + weather question. Args: { city: string, unit?: "F"|"C" }. If user says "degrees", "celsius", "centigrade", or "°C", set unit to "C". Default is "F".
- get-hourly-detail: Hour-by-hour forecast breakdown. USE THIS for: "hourly forecast", "what time will it rain", "temperature throughout the day". Args: { city: string }`,

  "task-manager": `
TASK MANAGER:
- get-tasks: All tasks in kanban board view. USE THIS for: "show tasks", "my work", "to-do list", "kanban", "what's on my plate". Args: {}
- add-task: Create a new task. USE THIS for: "create task", "add task", "new task", "remind me to". Args: { title: string, priority?: "low"|"medium"|"high"|"critical" }
- update-task-status: Move task to different status. Args: { taskId: string, status: "todo"|"in_progress"|"review"|"done" }
- get-overdue-tasks: Show overdue/late tasks. USE THIS for: "overdue", "late tasks", "what's behind schedule". Args: {}
- get-team-workload: Team capacity and workload. USE THIS for: "team workload", "who's busy", "team capacity". Args: {}
- get-team-members: List team members. USE THIS for: "show team", "who's on the team", "team members". Args: {}
- get-projects: List all projects. USE THIS for: "show projects", "our projects", "initiatives". Args: {}
- get-project-status: Detailed project status. Args: { projectId?: string }
- get-executive-summary: Executive/C-suite overview. USE THIS for: "executive summary", "high-level overview", "board summary". Args: {}
- get-trend-analysis: Performance trends over time. USE THIS for: "trends", "over time", "trajectory". Args: { period: string }`,
};

// ── Per-app greeting capability lines ──
const APP_GREETING_LINES: Record<string, string> = {
  "marketing-dashboard": "📊 **Marketing** — \"Show me KPIs\", \"How is Facebook doing?\", \"Compare Google vs TikTok\"\n💰 **Budget** — \"Budget status\", \"Any alerts?\"\n📄 **Reports** — \"Export monthly report\"",
  "weather-app": "🌤️ **Weather** — \"Weather in New York\", \"Hourly forecast for Chicago\"",
  "task-manager": "📋 **Tasks** — \"Show my tasks\", \"Create a task\", \"Team workload\"",
};

interface ConversationMessage {
  role: "user" | "assistant";
  text: string;
  toolName?: string;
}

/**
 * Build the full system prompt dynamically based on connected apps.
 * The LLM will ONLY see tools and capabilities for connected apps.
 */
function buildSystemPrompt(connectedAppIds: string[]): string {
  let prompt = BASE_PROMPT;

  if (connectedAppIds.length === 0) {
    prompt += "\n\nNO APPS ARE CONNECTED.\nFor any query, return tool \"none\" and tell the user to connect an app using the chips above the input.\nAvailable apps: Campaign Manager, Weather App, Task Manager.";
    return prompt;
  }

  // Add ONLY connected app tools
  const toolSections = connectedAppIds
    .map(id => APP_TOOL_DEFS[id])
    .filter(Boolean)
    .join("\n");
  prompt += "\n\nAVAILABLE TOOLS:" + toolSections;

  // Add ONLY connected app greeting capabilities
  const greetingLines = connectedAppIds
    .map(id => APP_GREETING_LINES[id])
    .filter(Boolean)
    .join("\n");
  prompt += "\n\nGREETING CAPABILITIES (use ONLY these for greetings):\n" + greetingLines;

  return prompt;
}

export async function classifyIntent(
  userMessage: string,
  conversationHistory: ConversationMessage[] = [],
  connectedAppIds: string[] = []
): Promise<ToolIntent> {
  if (!isLLMEnabled()) {
    return { tool: "error", args: {}, summary: "⚠️ **OpenAI API key is not configured.** Please add a valid VITE_OPENAI_API_KEY in your .env file." };
  }

  const systemPrompt = buildSystemPrompt(connectedAppIds);

  // Build conversation context — filter out greeting summaries to avoid confusion
  const recentHistory = conversationHistory
    .filter(m => !(m.role === "assistant" && m.text.includes("Here's what I can help with")))
    .slice(-6)
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.role === "assistant" && m.toolName
        ? "[Called tool: " + m.toolName + "] " + m.text.slice(0, 200)
        : m.text.slice(0, 300),
    }));

  try {
    console.log("[LLM] Calling OpenAI…", { model: OPENAI_MODEL, connectedApps: connectedAppIds, message: userMessage });
    console.log("[LLM] System prompt length:", systemPrompt.length, "chars");

    const requestBody = {
      model: OPENAI_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        ...recentHistory,
        { role: "user", content: userMessage },
      ],
      temperature: 0.2,
      max_tokens: 500,
    };

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + OPENAI_API_KEY,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error("[LLM] OpenAI API error:", response.status, errBody);
      let errMsg = "Service unavailable. Please try again.";
      if (response.status === 401) errMsg = "Invalid API key. Check your VITE_OPENAI_API_KEY.";
      if (response.status === 429) errMsg = "Rate limit exceeded. Please wait a moment.";
      return { tool: "error", args: {}, summary: "⚠️ **OpenAI API error (" + response.status + "):** " + errMsg };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim();
    console.log("[LLM] Raw response:", content);

    if (!content) {
      console.warn("[LLM] Empty response from OpenAI");
      return { tool: "error", args: {}, summary: "⚠️ **LLM returned an empty response.** Please try again." };
    }

    // Parse JSON — handle markdown wrapping and plain text responses
    const jsonStr = content.replace(/^```json?\s*/i, "").replace(/```\s*$/, "").trim();

    // If LLM returned plain text instead of JSON, treat as conversational
    if (!jsonStr.startsWith("{")) {
      console.log("[LLM] Response is plain text, treating as conversational:", jsonStr);
      return { tool: "none", args: {}, summary: jsonStr };
    }

    try {
      const parsed = JSON.parse(jsonStr) as ToolIntent;
      console.log("[LLM Intent]", parsed);
      return parsed;
    } catch (parseErr) {
      console.warn("[LLM] JSON parse failed, treating as conversational:", parseErr);
      return { tool: "none", args: {}, summary: content };
    }
  } catch (error) {
    console.error("LLM classification failed:", error);
    if (FALLBACK_ENABLED) {
      return { tool: "fallback", args: {}, summary: "" };
    }
    const errMsg = error instanceof Error ? error.message : "Unknown error";
    return { tool: "error", args: {}, summary: "⚠️ **LLM classification failed:** " + errMsg + ". Check your API key and try again." };
  }
}

// Map tool names to server IDs
export function getServerIdForTool(toolName: string): string | null {
  const campaignTools = [
    "get-marketing-kpis", "get-channel-performance", "compare-channels",
    "get-campaign-list", "get-campaign-detail", "get-budget-status",
    "get-alerts", "export-report", "get-ad-performance",
    "create-campaign", "update-campaign", "update-budget", "get-clients",
  ];
  const weatherTools = ["get-weather", "get-hourly-detail"];
  const taskTools = [
    "get-tasks", "add-task", "update-task-status", "get-overdue-tasks",
    "get-team-workload", "get-team-members", "get-projects",
    "get-project-status", "get-executive-summary", "get-trend-analysis",
  ];

  if (campaignTools.includes(toolName)) return "marketing-dashboard";
  if (weatherTools.includes(toolName)) return "weather-app";
  if (taskTools.includes(toolName)) return "task-manager";
  return null;
}
