import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  MCP_SERVERS,
  McpClient,
  connectToServer,
  type McpServerConfig,
  type McpTool,
  type ToolCallResult,
} from "../services/mcpClient";
import { createAppInstance, type AppInstance } from "../services/appBridgeManager";
import { classifyIntent, isLLMEnabled, isFallbackEnabled, getServerIdForTool, type ToolIntent } from "../services/llmClassifier";

/* ── Types ── */
interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  appInstanceId?: string;
  toolName?: string;
  timestamp: Date;
}

interface ConnectedServer {
  config: McpServerConfig;
  client: McpClient;
  tools: McpTool[];
}

/* ── Inject CSS ── */
const injectStyles = () => {
  if (document.getElementById("chat-styles")) return;
  const s = document.createElement("style");
  s.id = "chat-styles";
  s.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
    @keyframes spin { to{transform:rotate(360deg)} }
    @keyframes pulse { 0%,100%{opacity:.4} 50%{opacity:1} }

    .chat-textarea {
      resize: none; border: none; outline: none;
      font-family: 'Inter', sans-serif; font-size: 15px; line-height: 1.6;
      color: #1a1a1a; background: transparent; width: 100%; max-height: 200px; overflow-y: auto;
    }
    .chat-textarea::placeholder { color: #9ca3af; }
    .chat-textarea::-webkit-scrollbar { width: 4px; }
    .chat-textarea::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 2px; }

    .input-box {
      border: 1px solid #e5e7eb; border-radius: 24px; background: #ffffff;
      padding: 14px 20px; box-shadow: 0 1px 6px rgba(0,0,0,0.06);
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .input-box:focus-within {
      border-color: #a78bfa;
      box-shadow: 0 0 0 3px rgba(139,92,246,0.08), 0 1px 6px rgba(0,0,0,0.06);
    }

    .send-btn {
      width: 36px; height: 36px; border-radius: 50%; border: none;
      background: #1a1a1a; color: #fff; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s; flex-shrink: 0;
    }
    .send-btn:hover:not(:disabled) { background: #374151; transform: scale(1.05); }
    .send-btn:disabled { background: #e5e7eb; color: #9ca3af; cursor: default; }

    .sidebar-btn {
      padding: 10px 14px; border-radius: 10px; cursor: pointer;
      display: flex; align-items: center; gap: 12px;
      transition: background 0.15s; border: none; width: 100%;
      text-align: left; font-family: 'Inter', sans-serif; background: transparent;
    }
    .sidebar-btn:hover { background: rgba(0,0,0,0.04); }

    .app-chip {
      padding: 6px 14px; border-radius: 20px; border: 1px solid #e5e7eb;
      background: #fff; font-size: 13px; cursor: pointer; font-family: 'Inter', sans-serif;
      transition: all 0.15s; display: inline-flex; align-items: center; gap: 6px;
      color: #374151; font-weight: 500;
    }
    .app-chip:hover { border-color: #a78bfa; background: #faf5ff; }
    .app-chip.connected { border-color: #10b981; background: #ecfdf5; color: #065f46; }

    .quick-btn {
      padding: 10px 18px; border-radius: 16px; border: 1px solid #e5e7eb;
      background: #fff; font-size: 13px; cursor: pointer; font-family: 'Inter', sans-serif;
      transition: all 0.15s; color: #374151; font-weight: 500;
    }
    .quick-btn:hover { border-color: #c4b5fd; background: #faf5ff; transform: translateY(-1px); box-shadow: 0 2px 8px rgba(0,0,0,0.06); }

    .msg-enter { animation: fadeIn 0.3s ease-out; }

    .main-scroll::-webkit-scrollbar { width: 6px; }
    .main-scroll::-webkit-scrollbar-track { background: transparent; }
    .main-scroll::-webkit-scrollbar-thumb { background: #e5e7eb; border-radius: 3px; }
    .main-scroll::-webkit-scrollbar-thumb:hover { background: #d1d5db; }

    .tool-label {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 12px; border-radius: 8px; font-size: 12px;
      background: #f3f4f6; color: #6b7280; font-weight: 500; margin-bottom: 8px;
    }

    .sidebar-item:hover { background: rgba(255,255,255,0.08) !important; }
    .header-icon-btn:hover { background: #f3f4f6 !important; }
    .model-selector:hover { background: #f3f4f6 !important; border-radius: 12px; }
  `;
  document.head.appendChild(s);
};

/* ═══════════════════════════════════════════════════════════════════
   Chat App — ChatGPT / Claude-style UI
   ═══════════════════════════════════════════════════════════════════ */
export default function ChatApp() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [connectedServers, setConnectedServers] = useState<ConnectedServer[]>([]);
  const [activeApps, setActiveApps] = useState<string[]>([]);
  const [appInstances, setAppInstances] = useState<Map<string, AppInstance>>(new Map());
  const [connecting, setConnecting] = useState<string | null>(null);
  const [loadingTool, setLoadingTool] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [conversations, setConversations] = useState<{ id: string; title: string; date: Date }[]>([]);
  const [expandedDashboards, setExpandedDashboards] = useState<Set<string>>(new Set());

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const appContainerRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => { injectStyles(); }, []);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const autoResize = () => {
    const el = textareaRef.current;
    if (el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 200) + "px"; }
  };

  const addMessage = useCallback((msg: Omit<ChatMessage, "id" | "timestamp">) => {
    setMessages((prev) => [...prev, { ...msg, id: `msg-${Date.now()}-${Math.random()}`, timestamp: new Date() }]);
  }, []);

  /* ── Connect ── */
  const handleConnectServer = async (serverConfig: McpServerConfig) => {
    if (connectedServers.find((s) => s.config.id === serverConfig.id)) {
      if (!activeApps.includes(serverConfig.id)) setActiveApps((p) => [...p, serverConfig.id]);
      return;
    }
    setConnecting(serverConfig.id);
    try {
      const { client, tools } = await connectToServer(serverConfig);
      setConnectedServers((p) => [...p, { config: serverConfig, client, tools }]);
      setActiveApps((p) => [...p, serverConfig.id]);
      addMessage({ role: "system", text: `**${serverConfig.name}** connected — ${tools.length} tools available` });
    } catch (err) {
      addMessage({ role: "system", text: `Failed to connect to **${serverConfig.name}**: ${err instanceof Error ? err.message : "Unknown error"}` });
    }
    setConnecting(null);
  };

  /* ── Invoke tool ── */
  const invokeTool = async (server: ConnectedServer, tool: McpTool, args: Record<string, unknown>, userQuery?: string) => {
    setLoadingTool(true);
    try {
      const result: ToolCallResult = await server.client.callTool(tool.name, args);
      const resultText = result.content?.[0]?.text || "";
      const uiResourceUri = (tool as any)?._meta?.ui?.resourceUri;

      if (uiResourceUri) {
        // Always show a smart text summary FIRST
        const summary = generateSmartSummary(tool.name, resultText, userQuery);
        if (summary) {
          addMessage({ role: "assistant", text: summary });
        }

        const resourceResult = await server.client.readResource(uiResourceUri);
        const html = resourceResult.contents?.[0]?.text;
        if (html) {
          const instanceId = `instance-${Date.now()}`;
          setMessages((p) => [...p, { id: `msg-${Date.now()}-${Math.random()}`, role: "assistant", text: "__dashboard__", appInstanceId: instanceId, toolName: tool.name, timestamp: new Date() }]);
          setTimeout(() => {
            const container = appContainerRefs.current.get(instanceId);
            if (container) {
              const inst = createAppInstance(html, server.client, tool.name, server.config.id, container, args, result);
              setAppInstances((p) => new Map(p).set(instanceId, inst));
            }
          }, 100);
        }
      } else {
        addMessage({ role: "assistant", text: formatToolResult(tool.name, resultText) });
      }
    } catch (err) {
      addMessage({ role: "assistant", text: `Error: ${err instanceof Error ? err.message : "Tool call failed"}` });
    }
    setLoadingTool(false);
  };

  /* ── Handle send ── */
  const handleSend = async () => {
    const text = input.trim();
    if (!text || loadingTool) return;
    addMessage({ role: "user", text });
    setInput("");
    if (textareaRef.current) { textareaRef.current.style.height = "auto"; }

    if (messages.filter(m => m.role === "user").length === 0) {
      setConversations(prev => [{ id: `conv-${Date.now()}`, title: text.slice(0, 50), date: new Date() }, ...prev]);
    }

    const lowerText = text.toLowerCase();
    let matched = false;

    // ── LLM-based Intent Classification (if OpenAI key configured) ──
    if (isLLMEnabled()) {
      try {
        addMessage({ role: "assistant", text: "🧠 _Thinking..._" });
        const history = messages.slice(-8).map(m => ({ role: m.role as "user" | "assistant", text: m.text, toolName: m.toolName }));
        const intent = await classifyIntent(text, history, activeApps);
        // Remove "Thinking..." message
        setMessages(prev => prev.filter(m => m.text !== "🧠 _Thinking..._"));

        console.log("[LLM Result]", intent);

        if (intent.tool === "error") {
          // LLM error — show the error message, don't fall through
          matched = true;
          addMessage({ role: "assistant", text: intent.summary });
        } else if (intent.tool === "fallback") {
          // LLM couldn't classify — fall through to rule-based ONLY if fallback enabled
          console.log("[LLM] Returned fallback, fallback enabled:", isFallbackEnabled());
          if (!isFallbackEnabled()) {
            matched = true;
            // Generate context-aware greeting for greeting-like messages
            const greetWords = ["hi","hello","hey","help","what can you do","what do you do"];
            if (greetWords.some(w => lowerText.includes(w))) {
              const caps: string[] = [];
              if (activeApps.includes("marketing-dashboard")) caps.push('📊 **Marketing** — "Show me KPIs", "How is Facebook doing?", "Compare Google vs TikTok"\n💰 **Budget** — "Budget status", "Any alerts?"\n📄 **Reports** — "Export monthly report"');
              if (activeApps.includes("weather-app")) caps.push('🌤️ **Weather** — "Weather in New York", "Hourly forecast for Chicago"');
              if (activeApps.includes("task-manager")) caps.push('📋 **Tasks** — "Show my tasks", "Create a task", "Team workload"');
              if (caps.length > 0) {
                addMessage({ role: "assistant", text: `👋 Hi! I'm your Marketing Intelligence assistant. Here's what I can help with:\n\n${caps.join("\n")}\n\nJust type naturally — I'll figure out what you need!` });
              } else {
                addMessage({ role: "assistant", text: "👋 Hi! Connect an app using the chips above the input to get started." });
              }
            } else {
              addMessage({ role: "assistant", text: "⚠️ I couldn't process that request. Please try rephrasing, or check the browser console for details." });
            }
          }
        } else if (intent.tool === "none" && intent.summary) {
          matched = true;
          addMessage({ role: "assistant", text: intent.summary });
        } else if (intent.tool !== "none") {
          const serverId = getServerIdForTool(intent.tool);
          if (serverId) {
            const server = connectedServers.find(s => s.config.id === serverId && activeApps.includes(s.config.id));
            const tool = server?.tools.find(t => t.name === intent.tool);
            if (server && tool) {
              // Ensure unit is correctly set for weather tool based on user's words
              if (intent.tool === "get-weather") {
                const wantsCelsius = lowerText.includes("celsius") || lowerText.includes("centigrade") || lowerText.includes("°c") || (lowerText.includes("degree") && !lowerText.includes("fahrenheit"));
                if (wantsCelsius) intent.args.unit = "C";
              }
              if (intent.summary) {
                addMessage({ role: "assistant", text: `🤖 ${intent.summary}` });
              }
              matched = true;
              await invokeTool(server, tool, intent.args, text);
            } else {
              // Tool found by LLM but server not connected
              const serverName = serverId === "marketing-dashboard" ? "Campaign Manager" : serverId === "weather-app" ? "Weather App" : "Task Manager";
              addMessage({ role: "assistant", text: `I'd use **${intent.tool}** for that, but **${serverName}** isn't connected yet. Click its chip above to connect it! 👆` });
              matched = true;
            }
          }
        }

        if (matched) {
          setLoadingTool(false);
          return; // ← Skip rule-based when LLM succeeded
        }
        // If LLM returned fallback or no match, fall through to rule-based below
      } catch (e) {
        console.error("LLM classification failed:", e);
        setMessages(prev => prev.filter(m => m.text !== "🧠 _Thinking..._"));
        // Fall through to rule-based
      }
    }


    const extractPeriod = () => {
      if (lowerText.includes("today")) return "today";
      if (lowerText.includes("week")) return "last_week";
      if (lowerText.includes("quarter")) return "last_quarter";
      return "last_month";
    };

    const findTool = (name: string) => {
      for (const s of connectedServers) {
        if (!activeApps.includes(s.config.id)) continue;
        const t = s.tools.find((t) => t.name === name);
        if (t) return { server: s, tool: t };
      }
      return null;
    };

    // 1. Compare channels
    if (!matched && (lowerText.includes("compare") || lowerText.includes("vs") || lowerText.includes("versus"))) {
      const m = findTool("compare-channels");
      if (m) {
        const ch = ["facebook","google","linkedin","tiktok","instagram","twitter"];
        const found = ch.filter((c) => lowerText.includes(c));
        if (found.length >= 2) { matched = true; await invokeTool(m.server, m.tool, { channels: found, period: extractPeriod() }, text); }
        else if (found.length === 1) { matched = true; await invokeTool(m.server, m.tool, { channels: [...found, "google"], period: extractPeriod() }, text); }
        else if (lowerText.includes("all channel")) { matched = true; await invokeTool(m.server, m.tool, { channels: ch.slice(0, 4), period: extractPeriod() }, text); }
      }
    }
    // 2. Channel performance
    if (!matched && (lowerText.includes("how is") || lowerText.includes("how are") || lowerText.includes("channel detail") || lowerText.includes("performing"))) {
      const ch = ["facebook","google","linkedin","tiktok","instagram","twitter"];
      const found = ch.find((c) => lowerText.includes(c));
      if (found) { const m = findTool("get-channel-performance"); if (m) { matched = true; await invokeTool(m.server, m.tool, { channel: found, period: extractPeriod() }, text); } }
    }
    // 3. Alerts
    if (!matched && (lowerText.includes("alert") || lowerText.includes("attention") || lowerText.includes("problem") || lowerText.includes("wrong") || lowerText.includes("issue") || lowerText.includes("warning"))) {
      const m = findTool("get-alerts"); if (m) { matched = true; await invokeTool(m.server, m.tool, {}, text); }
    }
    // 4. Budget
    if (!matched && (lowerText.includes("budget") || lowerText.includes("pacing") || lowerText.includes("overspend"))) {
      if (lowerText.includes("update") || lowerText.includes("move") || lowerText.includes("reallocate") || lowerText.includes("increase") || lowerText.includes("decrease")) {
        const m = findTool("update-budget");
        if (m) { const ch = ["facebook","google","linkedin","tiktok","instagram","twitter"]; const channel = ch.find((c) => lowerText.includes(c)) || "facebook"; const amt = text.match(/\$?([\d,]+)/); const amount = amt ? parseInt(amt[1].replace(/,/g, "")) : 100000; matched = true; await invokeTool(m.server, m.tool, { channel, newBudget: amount }, text); }
      } else {
        const m = findTool("get-budget-status"); if (m) { matched = true; await invokeTool(m.server, m.tool, { month: "2026-04" }, text); }
      }
    }
    // 5. Campaigns
    if (!matched && (lowerText.includes("campaign") || lowerText.includes("top performing") || lowerText.includes("top-performing"))) {
      if (lowerText.includes("create") || lowerText.includes("new campaign") || lowerText.includes("launch")) {
        const m = findTool("create-campaign");
        if (m) { matched = true; const ch = ["facebook","google","linkedin","tiktok","instagram","twitter"]; const channel = ch.find((c) => lowerText.includes(c)) || "google"; await invokeTool(m.server, m.tool, { name: `New Campaign - ${new Date().toLocaleDateString()}`, channel, client: "Acme Corp", objective: "conversions", totalBudget: 50000, dailyBudget: 500 }, text); }
      } else if (lowerText.includes("pause") || lowerText.includes("update") || lowerText.includes("stop")) {
        const m = findTool("update-campaign"); if (m) { matched = true; await invokeTool(m.server, m.tool, { campaignId: text, status: "paused" }, text); }
      } else {
        const m = findTool("get-campaign-list");
        if (m) { matched = true; const ch = ["facebook","google","linkedin","tiktok","instagram","twitter"]; const channel = ch.find((c) => lowerText.includes(c)); const sortBy = lowerText.includes("roas") ? "roas" : lowerText.includes("conversion") ? "conversions" : "spend"; await invokeTool(m.server, m.tool, { sortBy, limit: 20, ...(channel ? { channel } : {}) }, text); }
      }
    }
    // 6. Ad performance
    if (!matched && (lowerText.includes("ad performance") || lowerText.includes("ads performing") || lowerText.includes("ad set"))) {
      const m = findTool("get-ad-performance");
      if (m) { const ch = ["facebook","google","linkedin","tiktok","instagram","twitter"]; matched = true; await invokeTool(m.server, m.tool, { channel: ch.find((c) => lowerText.includes(c)) || "google" }, text); }
    }
    // 7. Export
    if (!matched && (lowerText.includes("export") || lowerText.includes("download") || (lowerText.includes("report") && !lowerText.includes("client report")))) {
      const m = findTool("export-report"); if (m) { const ch = ["facebook","google","linkedin","tiktok","instagram","twitter"]; const channel = ch.find((c) => lowerText.includes(c)); matched = true; await invokeTool(m.server, m.tool, { period: extractPeriod(), ...(channel ? { channel } : {}) }, text); }
    }
    // 8. KPIs
    if (!matched && (lowerText.includes("kpi") || lowerText.includes("cac") || lowerText.includes("roi") || lowerText.includes("roas") || lowerText.includes("spend") || lowerText.includes("marketing") || lowerText.includes("dashboard") || lowerText.includes("metric") || lowerText.includes("conversion rate") || lowerText.includes("impressions") || lowerText.includes("clicks") || lowerText.includes("overview"))) {
      const m = findTool("get-marketing-kpis"); if (m) { matched = true; await invokeTool(m.server, m.tool, { period: extractPeriod() }, text); }
    }
    // 9. Tasks
    if (!matched && (lowerText.includes("task") || lowerText.includes("kanban") || lowerText.includes("todo") || lowerText.includes("to-do"))) {
      if (lowerText.includes("overdue") || lowerText.includes("late")) { const m = findTool("get-overdue-tasks"); if (m) { matched = true; await invokeTool(m.server, m.tool, {}, text); } }
      if (!matched && (lowerText.includes("create") || lowerText.includes("add") || lowerText.includes("new task"))) { const m = findTool("add-task"); if (m) { matched = true; const t = text.match(/(?:create|add)\s+(?:a\s+)?task[:\s]+(.+)/i); await invokeTool(m.server, m.tool, { title: t ? t[1].trim() : text, priority: "medium" }, text); } }
      if (!matched) { const m = findTool("get-tasks"); if (m) { matched = true; await invokeTool(m.server, m.tool, {}, text); } }
    }
    // 10-14
    if (!matched && (lowerText.includes("team") || lowerText.includes("workload") || lowerText.includes("capacity"))) { const m = findTool("get-team-workload") || findTool("get-team-members"); if (m) { matched = true; await invokeTool(m.server, m.tool, {}, text); } }
    if (!matched && (lowerText.includes("project") || lowerText.includes("initiative"))) { const m = findTool("get-projects") || findTool("get-project-status"); if (m) { matched = true; await invokeTool(m.server, m.tool, {}, text); } }
    if (!matched && (lowerText.includes("executive") || lowerText.includes("summary") || lowerText.includes("overall"))) { const m = findTool("get-executive-summary"); if (m) { matched = true; await invokeTool(m.server, m.tool, {}, text); } }
    if (!matched && (lowerText.includes("trend") || lowerText.includes("over time"))) { const m = findTool("get-trend-analysis"); if (m) { matched = true; await invokeTool(m.server, m.tool, { period: extractPeriod() }, text); } }
    if (!matched && (lowerText.includes("weather") || lowerText.includes("forecast") || lowerText.includes("temperature") || lowerText.includes("temparture") || lowerText.includes("temperate") || lowerText.includes("temp in") || lowerText.includes("climate") || lowerText.includes("rain") || lowerText.includes("sunny") || lowerText.includes("hot in") || lowerText.includes("cold in") || lowerText.includes("degrees"))) {
      const m = findTool("get-weather"); if (m) {
        // Extract city name — flexible parsing
        let city = "";
        // Pattern: "weather/forecast/temp in <city>"
        const inMatch = text.match(/\b(?:in|for|at|of)\s+([A-Za-z][A-Za-z\s]+?)(?:\?|!|$|\.|\,|\s+on\s)/i);
        if (inMatch) city = inMatch[1].trim();
        // Pattern: "<city> weather/forecast/temp"
        if (!city) { const beforeMatch = text.match(/^([A-Za-z][A-Za-z\s]+?)\s+(?:weather|forecast|temp)/i); if (beforeMatch) city = beforeMatch[1].trim(); }
        // Pattern: "weather <city>" (no preposition)
        if (!city) { const afterMatch = text.match(/(?:weather|forecast|temperature|temparture|temperate)\s+([A-Za-z][A-Za-z\s]+?)(?:\?|!|$|\.|\,)/i); if (afterMatch) city = afterMatch[1].trim(); }
        // Pattern: "Temperate in Cary NC on April 18" — keyword then "in <city>"
        if (!city) { const kwInMatch = text.match(/(?:temperate|temperature|temparture)\s+in\s+([A-Za-z][A-Za-z\s]+?)(?:\s+on\s|\?|!|$|\.|\,)/i); if (kwInMatch) city = kwInMatch[1].trim(); }
        // Fallback: take remaining words that aren't keywords or dates
        if (!city) {
          const stopWords = ["weather","forecast","temperature","temparture","temperate","temp","what","is","the","how","show","me","get","whats","what's","in","for","at","of","today","now","current","currently","on","degrees","tomorrow","monday","tuesday","wednesday","thursday","friday","saturday","sunday","january","february","march","april","may","june","july","august","september","october","november","december"];
          const words = text.split(/\s+/).filter(w => !stopWords.includes(w.toLowerCase()) && !/^\d+$/.test(w));
          city = words.join(" ").trim();
        }
        if (!city) city = "New York";
        const unit = (lowerText.includes("celsius") || lowerText.includes("centigrade") || lowerText.includes("°c") || (lowerText.includes("degree") && !lowerText.includes("fahrenheit"))) ? "C" : "F";
        matched = true; await invokeTool(m.server, m.tool, { city, unit }, text);
      }
    }
    // 15. Fallback by tool name
    if (!matched) {
      for (const s of connectedServers) {
        if (!activeApps.includes(s.config.id)) continue;
        for (const t of s.tools) { if (t.name.replace(/-/g, " ").split(" ").some((w: string) => w.length > 3 && lowerText.includes(w))) { matched = true; await invokeTool(s, t, {}, text); break; } }
        if (matched) break;
      }
    }
    if (!matched) {
      if (connectedServers.length === 0) {
        addMessage({ role: "assistant", text: "I don't have any apps connected yet. Connect an app using the chips above the input to get started." });
      } else {
        const examples: string[] = [];
        if (activeApps.includes("marketing-dashboard")) examples.push('"Show me marketing KPIs"', '"Compare Google vs Facebook"');
        if (activeApps.includes("weather-app")) examples.push('"Weather in New York"');
        if (activeApps.includes("task-manager")) examples.push('"Show my tasks"');
        addMessage({ role: "assistant", text: `I wasn't sure how to handle that. Try asking something like:\n\n${examples.map(e => `• *${e}*`).join("\n")}` });
      }
    }
  };

  const quickActions = [
    { icon: "📊", label: "Marketing KPIs", q: "Show marketing KPIs" },
    { icon: "💰", label: "Budget Status", q: "Budget status" },
    { icon: "🚨", label: "Active Alerts", q: "Any alerts?" },
    { icon: "📈", label: "Top Campaigns", q: "Show top campaigns" },
    { icon: "🔄", label: "Compare Channels", q: "Compare Google vs Facebook" },
    { icon: "📋", label: "Export Report", q: "Export monthly report" },
  ];

  const isEmpty = messages.length === 0;

  /* ═══ RENDER ═══ */
  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif", color: "#1a1a1a", background: "#f9fafb" }}>

      {/* ─── Sidebar Overlay ─── */}
      {sidebarOpen && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.3)", zIndex: 40, transition: "opacity 0.2s" }} onClick={() => setSidebarOpen(false)} />}

      {/* ─── Sidebar ─── */}
      <div style={{
        position: "fixed", left: 0, top: 0, bottom: 0, width: "280px", background: "#171717",
        zIndex: 50, display: "flex", flexDirection: "column" as const,
        transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
        transition: "transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
        boxShadow: sidebarOpen ? "4px 0 24px rgba(0,0,0,0.2)" : "none", color: "#e5e5e5",
      }}>
        {/* Sidebar Top */}
        <div style={{ padding: "14px 14px 10px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <button onClick={() => { setMessages([]); setSidebarOpen(false); }} style={{
            flex: 1, padding: "10px 14px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.1)", background: "transparent",
            cursor: "pointer", display: "flex", alignItems: "center", gap: "8px", fontWeight: 500,
            fontSize: "13px", fontFamily: "'Inter', sans-serif", color: "#e5e5e5",
          }}>
            <span style={{ fontSize: "15px" }}>+</span> New Chat
          </button>
          <button onClick={() => setSidebarOpen(false)} style={{
            width: "36px", height: "36px", borderRadius: "10px", border: "none", background: "transparent",
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", color: "#737373", marginLeft: "6px",
          }}>✕</button>
        </div>

        {/* Search */}
        <div style={{ padding: "4px 14px 12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 12px", borderRadius: "10px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <span style={{ fontSize: "13px", color: "#737373" }}>🔍</span>
            <span style={{ fontSize: "13px", color: "#737373" }}>Search chats...</span>
          </div>
        </div>

        {/* Conversations */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 8px" }}>
          <div style={{ padding: "8px 10px 6px", fontSize: "11px", fontWeight: 600, color: "#737373", textTransform: "uppercase" as const, letterSpacing: "0.5px" }}>Today</div>
          {conversations.length === 0 ? (
            <div style={{ padding: "20px 14px", textAlign: "center" as const, color: "#525252", fontSize: "13px" }}>No conversations yet</div>
          ) : conversations.map(c => (
            <div key={c.id} className="sidebar-item" style={{
              padding: "10px 14px", borderRadius: "10px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px",
              fontSize: "13px", color: "#d4d4d4", transition: "background 0.15s",
            }}>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const, flex: 1 }}>{c.title}</span>
            </div>
          ))}

          {/* Previous 7 Days placeholder */}
          <div style={{ padding: "12px 10px 6px", fontSize: "11px", fontWeight: 600, color: "#737373", textTransform: "uppercase" as const, letterSpacing: "0.5px" }}>Previous 7 Days</div>
          <div style={{ padding: "8px 14px", fontSize: "13px", color: "#525252" }}>—</div>
        </div>

        {/* Sidebar Bottom — Connected Apps & Tools */}
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          {/* App Marketplace */}
          <div style={{ padding: "10px 10px 4px" }}>
            <div style={{ padding: "4px 10px 6px", fontSize: "11px", fontWeight: 600, color: "#737373", textTransform: "uppercase" as const, letterSpacing: "0.5px" }}>MCP Apps</div>
            {MCP_SERVERS.map(srv => {
              const connected = !!connectedServers.find(s => s.config.id === srv.id);
              const isActive = activeApps.includes(srv.id);
              return (
                <div key={srv.id} className="sidebar-item" onClick={() => {
                  if (!connected) handleConnectServer(srv);
                  else setActiveApps(p => isActive ? p.filter(id => id !== srv.id) : [...p, srv.id]);
                }} style={{
                  padding: "8px 12px", borderRadius: "10px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px",
                  fontSize: "13px", color: connected ? "#e5e5e5" : "#737373", transition: "background 0.15s",
                  background: isActive ? "rgba(139,92,246,0.12)" : "transparent",
                }}>
                  <span style={{ fontSize: "16px" }}>{srv.icon}</span>
                  <span style={{ flex: 1, fontWeight: connected ? 500 : 400 }}>{srv.name}</span>
                  {connecting === srv.id ? (
                    <div style={{ width: "14px", height: "14px", border: "2px solid #8b5cf6", borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
                  ) : connected ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <span style={{ fontSize: "10px", color: "#737373" }}>{connectedServers.find(s => s.config.id === srv.id)?.tools.length} tools</span>
                      <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: isActive ? "#10b981" : "#525252" }} />
                    </div>
                  ) : (
                    <span style={{ fontSize: "12px", color: "#525252" }}>+ Add</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* User footer */}
          <div style={{ padding: "10px 14px", borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{
              width: "28px", height: "28px", borderRadius: "50%", background: "linear-gradient(135deg, #8b5cf6, #6366f1)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: 700, color: "#fff",
            }}>U</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "13px", fontWeight: 500, color: "#e5e5e5" }}>User</div>
              <div style={{ fontSize: "10px", color: "#737373" }}>Enterprise Plan</div>
            </div>
            <span style={{ fontSize: "14px", color: "#525252", cursor: "pointer" }}>⋯</span>
          </div>
        </div>
      </div>

      {/* ─── Main Area ─── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column" as const, minWidth: 0 }}>

        {/* Top Bar */}
        <div style={{ height: "56px", borderBottom: "1px solid #e5e7eb", display: "flex", alignItems: "center", padding: "0 20px", background: "#fff", flexShrink: 0 }}>
          {/* Left section */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: "200px" }}>
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="header-icon-btn" style={{
              width: "36px", height: "36px", borderRadius: "10px", border: "none", background: "transparent",
              cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", color: "#6b7280",
            }}>☰</button>
            <button onClick={() => { setMessages([]); }} className="header-icon-btn" style={{
              width: "36px", height: "36px", borderRadius: "10px", border: "1px solid #e5e7eb", background: "#fff",
              cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "15px", color: "#6b7280",
            }} title="New Chat">✏️</button>
          </div>

          {/* Center — model selector style */}
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <button className="model-selector" style={{
              display: "flex", alignItems: "center", gap: "8px", padding: "6px 14px", borderRadius: "12px",
              border: "none", background: "transparent", cursor: "pointer", fontSize: "15px", fontWeight: 600,
              color: "#1a1a1a", fontFamily: "'Inter', sans-serif",
            }}>
              <span style={{ fontSize: "16px" }}>⚡</span>
              Marketing Intelligence
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
          </div>

          {/* Right section — status + avatar */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: "200px", justifyContent: "flex-end" }}>
            {connectedServers.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "5px 12px", borderRadius: "20px", background: "#ecfdf5", border: "1px solid #d1fae5" }}>
                <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10b981", boxShadow: "0 0 6px rgba(16,185,129,0.4)" }} />
                <span style={{ fontSize: "12px", fontWeight: 500, color: "#065f46" }}>{connectedServers.length} app{connectedServers.length > 1 ? "s" : ""}</span>
              </div>
            )}
            {isLLMEnabled() ? (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "5px 12px", borderRadius: "20px", background: "#eff6ff", border: "1px solid #bfdbfe" }}>
                <span style={{ fontSize: "12px" }}>🧠</span>
                <span style={{ fontSize: "12px", fontWeight: 500, color: "#1e40af" }}>GPT-4o</span>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "5px 12px", borderRadius: "20px", background: "#f3f4f6", border: "1px solid #e5e7eb" }}>
                <span style={{ fontSize: "12px" }}>📋</span>
                <span style={{ fontSize: "12px", fontWeight: 500, color: "#6b7280" }}>Rules</span>
              </div>
            )}
            <div style={{
              width: "32px", height: "32px", borderRadius: "50%", background: "linear-gradient(135deg, #8b5cf6, #6366f1)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: 700, color: "#fff", cursor: "pointer",
            }}>U</div>
          </div>
        </div>

        {/* ─── Chat Messages ─── */}
        <div className="main-scroll" style={{ flex: 1, overflowY: "auto" }}>
          {isEmpty ? (
            /* ── Empty State ── */
            <div style={{ display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "center", height: "100%", padding: "40px 20px" }}>
              <div style={{ marginBottom: "32px", textAlign: "center" as const }}>
                <div style={{ fontSize: "48px", marginBottom: "20px" }}>⚡</div>
                <h1 style={{ fontSize: "28px", fontWeight: 700, color: "#1a1a1a", marginBottom: "10px", letterSpacing: "-0.5px" }}>Marketing Intelligence</h1>
                <p style={{ fontSize: "15px", color: "#6b7280", maxWidth: "460px", lineHeight: 1.6 }}>
                  Connect your marketing apps and ask questions about campaigns, budgets, performance metrics, and more.
                </p>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px", maxWidth: "480px", width: "100%", marginBottom: "32px" }}>
                {quickActions.map(a => (
                  <button key={a.label} className="quick-btn" onClick={() => {
                    if (connectedServers.length > 0) { setInput(a.q); }
                  }} style={{ textAlign: "left" as const, display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "18px" }}>{a.icon}</span>
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>

              {connectedServers.length === 0 && (
                <div style={{ textAlign: "center" as const }}>
                  <p style={{ fontSize: "13px", color: "#9ca3af", marginBottom: "12px" }}>Connect an app to get started</p>
                  <div style={{ display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" as const }}>
                    {MCP_SERVERS.map(srv => (
                      <button key={srv.id} className="app-chip" onClick={() => handleConnectServer(srv)}>
                        {connecting === srv.id ? (
                          <div style={{ width: "14px", height: "14px", border: "2px solid #8b5cf6", borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
                        ) : (
                          <span>{srv.icon}</span>
                        )}
                        {srv.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ── Messages ── */
            <div style={{ maxWidth: "768px", margin: "0 auto", padding: "24px 20px" }}>
              {messages.map((msg) => (
                <div key={msg.id} className="msg-enter" style={{ marginBottom: "24px" }}>
                  {msg.role === "user" ? (
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <div style={{
                        maxWidth: "85%", padding: "14px 20px", borderRadius: "20px 20px 4px 20px",
                        background: "#1a1a1a", color: "#fff", fontSize: "15px", lineHeight: 1.7,
                      }}>
                        {msg.text}
                      </div>
                    </div>
                  ) : msg.role === "system" ? (
                    <div style={{ display: "flex", justifyContent: "center" }}>
                      <div style={{ padding: "8px 16px", borderRadius: "12px", background: "#f3f4f6", fontSize: "13px", color: "#6b7280", maxWidth: "85%" }}>
                        <span dangerouslySetInnerHTML={{ __html: formatMessage(msg.text) }} />
                      </div>
                    </div>
                  ) : msg.appInstanceId ? (
                    <div style={{ maxWidth: "100%" }}>
                      <button onClick={() => setExpandedDashboards(prev => {
                        const next = new Set(prev);
                        next.has(msg.appInstanceId!) ? next.delete(msg.appInstanceId!) : next.add(msg.appInstanceId!);
                        return next;
                      })} style={{
                        display: "inline-flex", alignItems: "center", gap: "8px", padding: "8px 16px", borderRadius: "12px",
                        border: "1px solid #e5e7eb", background: expandedDashboards.has(msg.appInstanceId!) ? "#f3f4f6" : "#fff",
                        cursor: "pointer", fontSize: "13px", fontWeight: 500, color: "#6b7280", fontFamily: "'Inter', sans-serif",
                        transition: "all 0.15s", marginBottom: "8px",
                      }}>
                        <span>{expandedDashboards.has(msg.appInstanceId!) ? "▼" : "▶"}</span>
                        <span>📊</span> {expandedDashboards.has(msg.appInstanceId!) ? "Hide dashboard" : "View full dashboard"}
                        <span className="tool-label" style={{ margin: 0 }}>{msg.toolName}</span>
                      </button>
                      <div ref={(el) => { if (el) appContainerRefs.current.set(msg.appInstanceId!, el); }}
                        style={{
                          borderRadius: "16px", overflow: "hidden", border: "1px solid #e5e7eb",
                          background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                          display: expandedDashboards.has(msg.appInstanceId!) ? "block" : "none",
                          minHeight: expandedDashboards.has(msg.appInstanceId!) ? "400px" : "0",
                        }} />
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: "12px" }}>
                      <div style={{
                        width: "28px", height: "28px", borderRadius: "50%", flexShrink: 0, marginTop: "2px",
                        background: "linear-gradient(135deg, #8b5cf6, #6366f1)", display: "flex",
                        alignItems: "center", justifyContent: "center", fontSize: "13px",
                      }}>✨</div>
                      <div style={{ flex: 1, fontSize: "15px", lineHeight: 1.8, color: "#1a1a1a", paddingTop: "2px" }}>
                        <span dangerouslySetInnerHTML={{ __html: formatMessage(msg.text) }} />
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {loadingTool && (
                <div className="msg-enter" style={{ display: "flex", gap: "12px", marginBottom: "24px" }}>
                  <div style={{
                    width: "28px", height: "28px", borderRadius: "50%", flexShrink: 0,
                    background: "linear-gradient(135deg, #8b5cf6, #6366f1)", display: "flex",
                    alignItems: "center", justifyContent: "center", fontSize: "13px",
                  }}>✨</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 0" }}>
                    <div style={{ width: "20px", height: "20px", border: "2px solid #8b5cf6", borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
                    <span style={{ fontSize: "14px", color: "#6b7280" }}>Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* ─── Input Area ─── */}
        <div style={{ padding: "16px 20px 24px", background: "transparent" }}>
          <div style={{ maxWidth: "768px", margin: "0 auto" }}>
            {!isEmpty && (
              <div style={{ display: "flex", gap: "6px", marginBottom: "10px", flexWrap: "wrap" as const, justifyContent: "center" }}>
                {MCP_SERVERS.map(srv => {
                  const isConnected = !!connectedServers.find(s => s.config.id === srv.id);
                  return (
                    <button key={srv.id} className={`app-chip ${isConnected && activeApps.includes(srv.id) ? "connected" : ""}`}
                      onClick={() => {
                        if (!isConnected) handleConnectServer(srv);
                        else setActiveApps(p => p.includes(srv.id) ? p.filter(id => id !== srv.id) : [...p, srv.id]);
                      }}
                      style={{ fontSize: "12px", padding: "4px 12px", cursor: "pointer" }}>
                      {connecting === srv.id ? (
                        <div style={{ width: "12px", height: "12px", border: "2px solid #8b5cf6", borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
                      ) : (
                        <span style={{ fontSize: "13px" }}>{srv.icon}</span>
                      )}
                      {srv.name}
                      {isConnected && <span style={{ fontSize: "10px" }}>✓</span>}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="input-box">
              <textarea
                ref={textareaRef}
                className="chat-textarea"
                value={input}
                onChange={(e) => { setInput(e.target.value); autoResize(); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                placeholder={activeApps.length > 0 ? "Ask about campaigns, budgets, performance..." : "Connect an app above, then ask a question..."}
                rows={1}
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
                <div>
                  {activeApps.length > 0 && (
                    <span style={{ fontSize: "11px", color: "#9ca3af" }}>
                      {connectedServers.filter(s => activeApps.includes(s.config.id)).reduce((a, s) => a + s.tools.length, 0)} tools available
                    </span>
                  )}
                </div>
                <button className="send-btn" onClick={handleSend} disabled={!input.trim() || loadingTool}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" />
                  </svg>
                </button>
              </div>
            </div>

            <p style={{ textAlign: "center" as const, fontSize: "11px", color: "#b5b5b5", marginTop: "10px" }}>
              Marketing Intelligence can make mistakes. Verify important data.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Trigger CSV Download ── */
function triggerCsvDownload(rows: any[], reportName: string) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(","),
    ...rows.map(row => headers.map(h => {
      const val = row[h];
      const str = val == null ? "" : String(val);
      return str.includes(",") || str.includes('"') || str.includes("\n") ? `"${str.replace(/"/g, '""')}"` : str;
    }).join(","))
  ];
  const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${reportName.replace(/[^a-zA-Z0-9 _-]/g, "").replace(/\s+/g, "_")}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ── Format tool result ── */
function generateSmartSummary(toolName: string, resultText: string, userQuery?: string): string {
  try {
    const data = JSON.parse(resultText);
    const q = (userQuery || "").toLowerCase();

    if (toolName === "get-marketing-kpis") {
      const kpis = data.kpis || data;
      // kpis fields can be { value, change, previousValue } objects OR plain numbers
      const v = (field: any) => typeof field === "object" && field !== null ? field.value : (field || 0);
      const ch = (field: any) => typeof field === "object" && field !== null ? field.change : 0;
      const period = (kpis.period || data.period || "selected period").replace(/_/g, " ");

      if (q.includes("cac")) {
        const cacVal = v(kpis.cac);
        const cacChg = ch(kpis.cac);
        return `**Your CAC is $${cacVal.toFixed(2)}** for the ${period}.${cacChg ? ` That's ${cacChg > 0 ? "up" : "down"} ${Math.abs(cacChg).toFixed(1)}% from the previous period.` : ""}`;
      }
      if (q.includes("roi") || q.includes("roas")) { const val = v(kpis.roi); return `**Your ROAS is ${val.toFixed(2)}x** — for every $1 spent, you're generating $${val.toFixed(2)} in revenue.`; }
      if (q.includes("spend")) return `**Total marketing spend: $${v(kpis.totalSpend).toLocaleString()}** for the ${period}.`;
      if (q.includes("conversion")) return `**Conversion rate: ${v(kpis.conversionRate).toFixed(2)}%** with ${v(kpis.totalConversions || kpis.conversions).toLocaleString()} total conversions.`;
      if (q.includes("click") || q.includes("ctr")) return `**Total clicks: ${v(kpis.totalClicks).toLocaleString()}** for the ${period}.`;
      if (q.includes("impression")) return `**Total impressions: ${v(kpis.totalImpressions).toLocaleString()}** for the ${period}.`;
      // Generic KPI summary
      return `**Marketing Overview (${period}):** Spend $${v(kpis.totalSpend).toLocaleString()} • ROAS ${v(kpis.roi).toFixed(2)}x • CAC $${v(kpis.cac).toFixed(2)} • Clicks ${v(kpis.totalClicks).toLocaleString()}`;
    }
    if (toolName === "get-alerts" && data.alerts) {
      return `**${data.count || data.alerts.length} active alert${data.count !== 1 ? "s" : ""}** — ${data.summary?.critical || 0} critical, ${data.summary?.warning || 0} warnings.`;
    }
    if (toolName === "get-budget-status") {
      return `**Budget ${(data.utilizationRate || 0).toFixed(0)}% utilized** — $${(data.totalSpent || 0).toLocaleString()} of $${(data.totalAllocated || 0).toLocaleString()} spent.`;
    }
    if (toolName === "get-campaign-list") {
      return `**${data.count || 0} campaigns found.** Sorted by ${data.sortBy || "performance"}.`;
    }
    if (toolName === "get-channel-performance") {
      const s = data.summary || data;
      return `**${data.channel} performance:** $${(s.spend || s.totalSpend || 0).toLocaleString()} spend • ROAS ${(s.roas || 0).toFixed(2)}x • ${(s.clicks || s.totalClicks || 0).toLocaleString()} clicks.`;
    }
    if (toolName === "compare-channels") {
      const names = (data.channels || []).map((c: any) => c.channel).join(" vs ");
      return `**Channel comparison: ${names}.** ${data.recommendation || ""}`;
    }
    return "";
  } catch { return ""; }
}

function formatToolResult(toolName: string, resultText: string): string {
  try {
    const data = JSON.parse(resultText);

    if (toolName === "get-weather" && data.city) {
      const c = data.current || {};
      const u = data.defaultUnit || "F";
      const toC = (f: number) => Math.round((f - 32) * 5 / 9);
      const tv = (f: number) => u === "C" ? toC(f) : f;
      const uLabel = `°${u}`;
      const lines = [
        `**${c.icon || "🌤️"} ${data.city}, ${data.country || ""}** — ${c.description || ""}\n`,
        `🌡️ **${tv(c.temp)}${uLabel}** (Feels like ${tv(c.feelsLike)}${uLabel})`,
        `💨 Wind: ${c.windSpeed} mph ${c.windDir} • 💧 Humidity: ${c.humidity}%`,
        `👁️ Visibility: ${c.visibility} mi • ☀️ UV: ${c.uvIndex}`,
      ];
      if (data.forecast?.length) {
        lines.push(`\n**📅 Forecast:**`);
        for (const d of data.forecast.slice(0, 5)) {
          lines.push(`${d.icon} **${d.date}** — ${tv(d.high)}°/${tv(d.low)}${uLabel} ${d.description}${d.precipitation > 20 ? ` 💧${d.precipitation}%` : ""}`);
        }
      }
      if (data.alerts?.length) {
        lines.push(`\n⚠️ **Alerts:** ${data.alerts.join(" • ")}`);
      }
      return lines.join("\n");
    }

    if (toolName === "get-alerts" && data.alerts) {
      const sev: Record<string,string> = { critical: "🔴", warning: "🟡", info: "🔵" };
      const lines = [`**🚨 Alerts** — ${data.count} active\n`, `Critical: ${data.summary?.critical||0} • Warning: ${data.summary?.warning||0} • Info: ${data.summary?.info||0}\n`];
      for (const a of data.alerts.slice(0, 8)) lines.push(`${sev[a.severity]||"⚪"} **${a.type?.replace(/_/g," ")}** — ${a.message}`);
      return lines.join("\n");
    }
    if (toolName === "get-budget-status" && data.channels) {
      const lines = [`**💰 Budget Status** — ${data.month||"Current Month"}\n`, `Total: $${(data.totalAllocated||0).toLocaleString()} allocated • $${(data.totalSpent||0).toLocaleString()} spent • ${(data.utilizationRate||0).toFixed(0)}% utilized\n`];
      for (const ch of data.channels) { const p = ch.utilizationRate?.toFixed(0)||"0"; lines.push(`${Number(p)>90?"🔴":Number(p)>70?"🟡":"🟢"} **${ch.channel}** — $${(ch.spent||0).toLocaleString()} / $${(ch.allocated||0).toLocaleString()} (${p}%)`); }
      return lines.join("\n");
    }
    if (toolName === "get-campaign-list" && data.campaigns) {
      const lines = [`**📋 Campaigns** — ${data.count} found\n`];
      for (const c of data.campaigns.slice(0, 10)) { lines.push(`${c.status==="active"?"🟢":c.status==="paused"?"🟡":"⚪"} **${c.name}** (${c.channel}) — $${(c.totalSpend||0).toLocaleString()} • ROAS ${(c.roas||0).toFixed(1)}x`); }
      return lines.join("\n");
    }
    if (toolName === "get-channel-performance" && data.channel) {
      const s = data.summary || data;
      return `**📊 ${data.channel} Performance**\n\nSpend: $${(s.spend||s.totalSpend||0).toLocaleString()} • Clicks: ${(s.clicks||s.totalClicks||0).toLocaleString()} • CTR: ${(s.ctr||0).toFixed(2)}% • ROAS: ${(s.roas||0).toFixed(2)}x • CPA: $${(s.cpa||0).toFixed(2)}`;
    }
    if (toolName === "compare-channels" && data.channels) {
      const lines = [`**🔄 Channel Comparison**\n`];
      for (const ch of data.channels) lines.push(`**${ch.channel}** — Spend: $${(ch.spend||0).toLocaleString()} • ROAS: ${(ch.roas||0).toFixed(2)}x • CPA: $${(ch.cpa||0).toFixed(2)}`);
      if (data.recommendation) lines.push(`\n💡 **Insight:** ${data.recommendation}`);
      return lines.join("\n");
    }
    if (toolName === "get-clients" && data.clients) {
      const lines = [`**🏢 Clients** — ${data.count} companies\n`];
      for (const c of data.clients) {
        lines.push(`**${c.name}** (${c.industry}, ${c.tier}) — ${c.activeCampaigns} campaigns • $${(c.totalSpend||0).toLocaleString()} spend • ROI ${(c.roi||0).toFixed(2)}x`);
      }
      return lines.join("\n");
    }
    if (toolName === "get-campaign-detail" && data.name) {
      const s = data.summary || {};
      const lines = [
        `**📊 Campaign: ${data.name}**\n`,
        `Channel: ${data.channel} • Client: ${data.client} • Status: ${data.status}`,
        `Budget: $${(data.totalBudget||0).toLocaleString()} • Spent: $${(s.spend||0).toLocaleString()} (${(s.budgetUtilization||0).toFixed(0)}% used)`,
        `ROAS: ${(s.roas||0).toFixed(2)}x • CPA: $${(s.cpa||0).toFixed(2)} • CTR: ${(s.ctr||0).toFixed(2)}%`,
        `Conversions: ${(s.conversions||0).toLocaleString()} • Revenue: $${(s.revenue||0).toLocaleString()}\n`,
      ];
      if (data.dailyMetrics?.length) {
        const best = data.dailyMetrics.reduce((a: any, b: any) => ((b.roas * (b.conversions || 1)) > (a.roas * (a.conversions || 1)) ? b : a), data.dailyMetrics[0]);
        lines.push(`📈 **Best day:** ${best.date} — ROAS ${(best.roas||0).toFixed(2)}x • ${best.conversions} conversions • $${(best.spend||0).toLocaleString()} spend`);
      }
      if (data.adSets?.length) {
        lines.push(`\n**Ad Sets** (${data.adSets.length}):`);
        for (const a of data.adSets.slice(0, 5)) lines.push(`• ${a.name} — $${(a.spend||0).toLocaleString()} • ROAS ${(a.roas||0).toFixed(2)}x • ${a.conversions} conv`);
      }
      return lines.join("\n");
    }
    if (toolName === "get-campaign-detail" && data.error) {
      return `⚠️ ${data.error}`;
    }
    if (toolName === "export-report" && data.data) {
      // Trigger actual CSV download
      triggerCsvDownload(data.data, data.reportName || "Marketing Report");
      return `**📄 Report Downloaded!**\n\n✅ ${data.rowCount || data.data.length} rows exported • ${data.reportName || "Report"}\n\nThe CSV file has been saved to your downloads folder.`;
    }
    if (toolName === "export-report" && data.rows) {
      triggerCsvDownload(data.rows, "Marketing Report");
      return `**📄 Report Downloaded!**\n\n✅ ${data.rows.length} rows exported • Period: ${data.period||"N/A"} • ${data.channel?`Channel: ${data.channel}`:"All channels"}\n\nThe CSV file has been saved to your downloads folder.`;
    }

    const keys = Object.keys(data);
    if (keys.length <= 12) return keys.map(k => `**${k}:** ${typeof data[k]==="object"?JSON.stringify(data[k]).slice(0,120):data[k]}`).join("\n");
    return "```\n" + JSON.stringify(data, null, 2).slice(0, 1500) + "\n```";
  } catch { return resultText || "Done."; }
}

/* ── Markdown formatter ── */
function formatMessage(text: string): string {
  return text
    .replace(/```\n?([\s\S]*?)```/g, '<pre style="background:#f3f4f6;padding:14px 16px;border-radius:12px;font-size:13px;overflow-x:auto;margin:10px 0;border:1px solid #e5e7eb;font-family:\'JetBrains Mono\',monospace;line-height:1.6;color:#1a1a1a">$1</pre>')
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, '<code style="background:#f3f4f6;color:#7c3aed;padding:2px 6px;border-radius:5px;font-size:13px;font-family:\'JetBrains Mono\',monospace">$1</code>')
    .replace(/\n/g, "<br/>");
}
