/**
 * Campaign Manager MCP App Server — 12 Tools
 * Enterprise marketing intelligence with real SQLite data.
 */
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";
import {
  getMarketingData,
  getChannelPerformance,
  compareChannels,
  getCampaignList,
  getCampaignDetail,
  getAdPerformance,
  createCampaign,
  updateCampaign,
  getBudgetStatus,
  updateBudget,
  getAlerts,
  exportReport,
  getClients,
} from "./db.js";

const DIST_DIR = import.meta.dirname;

// Resolve the bundled (single-file) mcp-app.html for both dev (tsx watch on .ts)
// and prod (compiled to dist-server/). The un-bundled mcp-app.html in the server
// root references /src/mcp-app.tsx which the sandboxed iframe (origin: null)
// cannot load — so we MUST serve the inlined build from dist/.
import { existsSync } from "node:fs";
const HTML_CANDIDATES = [
  path.join(DIST_DIR, "dist", "mcp-app.html"),             // dev: servers/marketing-dashboard/dist/mcp-app.html
  path.join(DIST_DIR, "..", "dist", "mcp-app.html"),       // prod: dist-server/ -> ../dist/mcp-app.html
  path.join(DIST_DIR, "mcp-app.html"),                     // last-resort fallback (un-bundled source)
];
const HTML_PATH = HTML_CANDIDATES.find((p) => existsSync(p)) ?? HTML_CANDIDATES[0];

/**
 * Creates the Campaign Manager MCP server with 12 tools and UI resources.
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: "Campaign Manager",
    version: "2.0.0",
  });

  // ─── Tool 1: Get Marketing KPIs (with UI View) ────────────────────
  const kpiResourceUri = "ui://get-marketing-kpis/mcp-app.html";

  registerAppTool(
    server,
    "get-marketing-kpis",
    {
      title: "Marketing KPIs Dashboard",
      description:
        "Shows an interactive marketing dashboard with KPI cards (CAC, ROI, Spend, Conversion Rate), trend charts, and channel performance breakdown. Ask about marketing metrics, KPIs, CAC, ROI, ad spend, or campaign performance.",
      inputSchema: {
        period: z
          .enum(["today", "last_week", "last_month", "last_quarter"])
          .default("last_month")
          .describe("Time period for the KPI data"),
        channel: z
          .string()
          .optional()
          .describe("Filter by specific channel (e.g., google, facebook, linkedin, tiktok). Omit for all channels."),
        chartType: z
          .enum(["auto", "line", "bar", "pie", "doughnut", "radar", "polar"])
          .default("auto")
          .describe("Chart type: pie/doughnut for spend breakdown, bar for comparison, line for trends, radar for multi-dimensional, polar for radial distribution. 'auto' picks the best."),
      },
      _meta: { ui: { resourceUri: kpiResourceUri } },
    },
    async (args: Record<string, unknown>) => {
      const period = (args.period as string) || "last_month";
      const channel = args.channel as string | undefined;
      const chartType = (args.chartType as string) || "auto";
      const data = getMarketingData(period, channel);
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ ...data, chartType }) }],
      };
    }
  );

  registerAppResource(
    server,
    kpiResourceUri,
    kpiResourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => {
      const html = await fs.readFile(HTML_PATH, "utf-8");
      return {
        contents: [
          { uri: kpiResourceUri, mimeType: RESOURCE_MIME_TYPE, text: html },
        ],
      };
    }
  );

  // ─── Tool 2: Get Channel Performance ──────────────────────────────
  server.tool(
    "get-channel-performance",
    "Deep dive into a single channel — daily breakdown, top campaigns, ad set performance. Ask 'How is Facebook performing?' or 'Show Google Ads details'.",
    {
      channel: z.string().describe("Channel name (e.g., facebook, google, linkedin, tiktok, instagram, twitter)"),
      period: z.enum(["today", "last_week", "last_month", "last_quarter"]).default("last_month").describe("Time period"),
    },
    async ({ channel, period }) => {
      const data = getChannelPerformance(channel, period);
      if (!data) {
        return { content: [{ type: "text" as const, text: JSON.stringify({ error: `Channel "${channel}" not found` }) }] };
      }
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  // ─── Tool 3: Compare Channels ─────────────────────────────────────
  server.tool(
    "compare-channels",
    "Side-by-side comparison of 2+ channels: spend, ROAS, CPA, conversions. Ask 'Compare Google vs Facebook' or 'Compare all channels'.",
    {
      channels: z.array(z.string()).min(2).describe("List of channel names to compare"),
      period: z.enum(["today", "last_week", "last_month", "last_quarter"]).default("last_month").describe("Time period"),
    },
    async ({ channels, period }) => {
      const data = compareChannels(channels, period);
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  // ─── Tool 4: Get Campaign List ────────────────────────────────────
  server.tool(
    "get-campaign-list",
    "List all campaigns with filters. Ask 'Show top campaigns', 'Show Facebook campaigns', or 'Show active campaigns for Acme Corp'. Supports sorting by spend, roas, conversions.",
    {
      channel: z.string().optional().describe("Filter by channel (e.g., facebook, google)"),
      status: z.enum(["active", "paused", "completed", "draft"]).optional().describe("Filter by status"),
      client: z.string().optional().describe("Filter by client name"),
      sortBy: z.enum(["spend", "roas", "conversions"]).default("spend").describe("Sort campaigns by metric"),
      limit: z.number().default(20).describe("Max campaigns to return"),
      period: z.enum(["today", "last_week", "last_month", "last_quarter"]).optional().describe("Time period to filter metrics"),
    },
    async (args) => {
      const data = getCampaignList(args);
      return { content: [{ type: "text" as const, text: JSON.stringify({ campaigns: data, count: data.length }) }] };
    }
  );

  // ─── Tool 5: Get Campaign Detail ──────────────────────────────────
  server.tool(
    "get-campaign-detail",
    "Single campaign deep dive — daily metrics, ad sets, creatives, budget pacing. Provide the campaign ID or name.",
    {
      campaignId: z.string().describe("The campaign ID or name to get details for"),
    },
    async ({ campaignId }) => {
      const data = getCampaignDetail(campaignId);
      if (!data) {
        return { content: [{ type: "text" as const, text: JSON.stringify({ error: `Campaign "${campaignId}" not found` }) }] };
      }
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  // ─── Tool 6: Get Ad Performance ───────────────────────────────────
  server.tool(
    "get-ad-performance",
    "Returns ad performance data for a specific channel or campaign. Called by the dashboard View for drill-downs. Ask 'How are Facebook ads performing?' or 'Ad performance for Google'.",
    {
      channel: z.string().describe("The channel or campaign name (e.g., facebook, google, linkedin)"),
    },
    async ({ channel }) => {
      const detail = getAdPerformance(channel);
      if (!detail) {
        return { content: [{ type: "text" as const, text: JSON.stringify({ error: `"${channel}" not found` }) }] };
      }
      return { content: [{ type: "text" as const, text: JSON.stringify(detail) }] };
    }
  );

  // ─── Tool 7: Create Campaign ──────────────────────────────────────
  server.tool(
    "create-campaign",
    "Create a new marketing campaign. Ask 'Create a new Google Search campaign for Acme Corp with $50,000 budget'.",
    {
      name: z.string().describe("Campaign name"),
      channel: z.string().describe("Channel (e.g., google, facebook, linkedin, tiktok)"),
      client: z.string().describe("Client name (e.g., Acme Corp, TechStart Inc)"),
      objective: z.enum(["awareness", "conversions", "traffic", "leads"]).default("conversions").describe("Campaign objective"),
      totalBudget: z.number().describe("Total campaign budget in dollars"),
      dailyBudget: z.number().describe("Daily budget in dollars"),
      startDate: z.string().optional().describe("Start date (YYYY-MM-DD, defaults to today)"),
      targetAudience: z.string().optional().describe("Target audience description"),
    },
    async (args) => {
      const result = createCampaign(args);
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    }
  );

  // ─── Tool 8: Update Campaign ──────────────────────────────────────
  server.tool(
    "update-campaign",
    "Update a campaign's status, budget, or dates. Ask 'Pause the LinkedIn Lead Gen campaign' or 'Increase budget for FB Brand Awareness'.",
    {
      campaignId: z.string().describe("Campaign ID or name"),
      status: z.enum(["active", "paused", "completed", "draft"]).optional().describe("New status"),
      totalBudget: z.number().optional().describe("New total budget"),
      dailyBudget: z.number().optional().describe("New daily budget"),
      endDate: z.string().optional().describe("New end date (YYYY-MM-DD)"),
      name: z.string().optional().describe("New campaign name"),
    },
    async ({ campaignId, ...updates }) => {
      const result = updateCampaign(campaignId, updates);
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    }
  );

  // ─── Tool 9: Get Budget Status ────────────────────────────────────
  server.tool(
    "get-budget-status",
    "Budget pacing across all channels — allocated vs spent, over/under alerts. Ask 'Which campaigns are over budget?' or 'Show budget status'.",
    {
      month: z.string().optional().describe("Month in YYYY-MM format (defaults to current month)"),
    },
    async ({ month }) => {
      const data = getBudgetStatus(month);
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  // ─── Tool 10: Update Budget ───────────────────────────────────────
  server.tool(
    "update-budget",
    "Reallocate budget for a channel. Ask 'Move $5000 from Facebook to TikTok' or 'Increase Google Ads budget to $150,000'.",
    {
      channel: z.string().describe("Channel name"),
      newBudget: z.number().describe("New allocated budget amount in dollars"),
      month: z.string().optional().describe("Month in YYYY-MM format (defaults to current)"),
    },
    async ({ channel, newBudget, month }) => {
      const result = updateBudget(channel, newBudget, month);
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    }
  );

  // ─── Tool 11: Get Alerts ──────────────────────────────────────────
  server.tool(
    "get-alerts",
    "Proactive alerts — budget overspend, low ROAS, declining CTR, overdue tasks. Ask 'Any alerts I should know about?' or 'What needs attention?'.",
    {},
    async () => {
      const data = getAlerts();
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            alerts: data,
            count: data.length,
            summary: {
              critical: data.filter(a => a.severity === "critical").length,
              warning: data.filter(a => a.severity === "warning").length,
              info: data.filter(a => a.severity === "info").length,
            },
          }),
        }],
      };
    }
  );

  // ─── Tool 12: Export Report ───────────────────────────────────────
  server.tool(
    "export-report",
    "Generate a report with daily metrics for a date range. Ask 'Export monthly ROI report' or 'Export Facebook performance report'.",
    {
      channel: z.string().optional().describe("Filter by channel name"),
      period: z.enum(["last_week", "last_month", "last_quarter"]).default("last_month").describe("Time period"),
    },
    async (args) => {
      const data = exportReport(args);
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  // ─── Tool 13: Get Clients ───────────────────────────────────────
  server.tool(
    "get-clients",
    "List all clients/companies with their campaign stats, spend, and ROI. Ask 'Show me our clients' or 'List companies'.",
    {},
    async () => {
      const data = getClients();
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  return server;
}
