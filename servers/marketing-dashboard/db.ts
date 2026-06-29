/**
 * Campaign Manager — SQLite Query Layer
 * Replaces mock data.ts with real SQL queries against marketing.db
 * All functions are synchronous (better-sqlite3) and return typed objects.
 */
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Resolve DB path for both dev (tsx watch on .ts) and prod (compiled to dist-server/)
const DB_CANDIDATES = [
  path.join(__dirname, "..", "..", "database", "marketing.db"),       // dev: servers/marketing-dashboard/ -> MCPApps/database
  path.join(__dirname, "..", "..", "..", "database", "marketing.db"), // prod: servers/marketing-dashboard/dist-server/ -> MCPApps/database
];
const DB_PATH = DB_CANDIDATES.find((p) => fs.existsSync(p)) ?? DB_CANDIDATES[0];

let _db: Database.Database | null = null;
function db(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH, { readonly: false });
    _db.pragma("journal_mode = WAL");
    _db.pragma("foreign_keys = ON");
  }
  return _db;
}

// ─── Helpers ─────────────────────────────────────────────

// Anchor "now" to the latest date that exists in DailyMetric, so demo data
// remains usable even after the system clock has moved past the seeded range.
// Falls back to real "today" if the table is empty or unavailable.
let _anchorDate: string | null = null;
let _anchorCheckedAt = 0;
function getAnchorDate(): Date {
  const nowMs = Date.now();
  // Re-check once a minute (cheap; lets a re-seed take effect without restart)
  if (!_anchorDate || nowMs - _anchorCheckedAt > 60_000) {
    try {
      const row = db().prepare(`SELECT MAX(date) AS d FROM DailyMetric`).get() as any;
      _anchorDate = row?.d || null;
    } catch {
      _anchorDate = null;
    }
    _anchorCheckedAt = nowMs;
  }
  const real = new Date();
  if (!_anchorDate) return real;
  const anchor = new Date(_anchorDate + "T00:00:00");
  // If the seeded data is already in the future relative to the system clock
  // (or within the same day), just use the real clock.
  return anchor.getTime() < real.getTime() ? anchor : real;
}

function periodToDateRange(period: string): { startDate: string; endDate: string; label: string } {
  const now = getAnchorDate();
  const end = now.toISOString().split("T")[0];
  let start: string;
  let label: string;
  switch (period) {
    case "today":
      start = end;
      label = "Today";
      break;
    case "last_week": {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      start = d.toISOString().split("T")[0];
      label = "Last 7 Days";
      break;
    }
    case "last_month": {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
      start = d.toISOString().split("T")[0];
      label = "Last 30 Days";
      break;
    }
    case "last_quarter": {
      const d = new Date(now);
      d.setDate(d.getDate() - 90);
      start = d.toISOString().split("T")[0];
      label = "Last 90 Days";
      break;
    }
    default: {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
      start = d.toISOString().split("T")[0];
      label = "Last 30 Days";
    }
  }
  return { startDate: start, endDate: end, label };
}

function prevPeriodRange(startDate: string, endDate: string): { prevStart: string; prevEnd: string } {
  const s = new Date(startDate);
  const e = new Date(endDate);
  const days = Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
  const ps = new Date(s);
  ps.setDate(ps.getDate() - days);
  const pe = new Date(s);
  pe.setDate(pe.getDate() - 1);
  return { prevStart: ps.toISOString().split("T")[0], prevEnd: pe.toISOString().split("T")[0] };
}

function pctChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ─── Platform URL Map ────────────────────────────────────
const platformUrls: Record<string, string> = {
  meta: "https://business.facebook.com/adsmanager",
  google: "https://ads.google.com",
  linkedin: "https://www.linkedin.com/campaignmanager",
  tiktok: "https://ads.tiktok.com",
  instagram: "https://business.facebook.com/adsmanager",
  twitter: "https://ads.twitter.com",
};

// ─── 1. get-marketing-kpis ──────────────────────────────
// Returns the SAME shape as the old data.ts so the existing mcp-app.tsx View works unchanged.

export interface KpiResult {
  period: string;
  cac: { value: number; change: number; previousValue: number };
  roi: { value: number; change: number; previousValue: number };
  totalSpend: { value: number; change: number; previousValue: number };
  conversionRate: { value: number; change: number; previousValue: number };
  totalClicks: { value: number; change: number; previousValue: number };
  totalImpressions: { value: number; change: number; previousValue: number };
}

export interface ChannelRow {
  channel: string;
  spend: number;
  clicks: number;
  impressions: number;
  conversions: number;
  ctr: number;
  cpa: number;
  color: string;
  logo: string;
  url: string;
}

export interface TrendRow {
  date: string;
  cac: number;
  roi: number;
  spend: number;
}

export interface MarketingData {
  kpis: KpiResult;
  channels: ChannelRow[];
  trend: TrendRow[];
}

function aggregateMetrics(startDate: string, endDate: string, channelId?: string) {
  if (channelId) {
    return db().prepare(`
      SELECT
        COALESCE(SUM(dm.spend), 0) AS totalSpend,
        COALESCE(SUM(dm.clicks), 0) AS totalClicks,
        COALESCE(SUM(dm.impressions), 0) AS totalImpressions,
        COALESCE(SUM(dm.conversions), 0) AS totalConversions,
        COALESCE(SUM(dm.revenue), 0) AS totalRevenue
      FROM DailyMetric dm
      JOIN Campaign ca ON dm.campaignId = ca.id
      WHERE dm.date BETWEEN ? AND ? AND ca.channelId = ?
    `).get(startDate, endDate, channelId) as any;
  }
  return db().prepare(`
    SELECT
      COALESCE(SUM(spend), 0) AS totalSpend,
      COALESCE(SUM(clicks), 0) AS totalClicks,
      COALESCE(SUM(impressions), 0) AS totalImpressions,
      COALESCE(SUM(conversions), 0) AS totalConversions,
      COALESCE(SUM(revenue), 0) AS totalRevenue
    FROM DailyMetric
    WHERE date BETWEEN ? AND ?
  `).get(startDate, endDate) as any;
}

export function getMarketingData(period: string = "today", channel?: string): MarketingData {
  const { startDate, endDate, label } = periodToDateRange(period);
  const { prevStart, prevEnd } = prevPeriodRange(startDate, endDate);

  // If a specific channel is requested, find its ID
  let channelId: string | undefined;
  let channelLabel: string | undefined;
  if (channel) {
    const ch = db().prepare(`
      SELECT id, name FROM Channel
      WHERE LOWER(name) LIKE ? OR LOWER(platform) LIKE ?
      LIMIT 1
    `).get(`%${channel.toLowerCase()}%`, `%${channel.toLowerCase()}%`) as any;
    if (ch) {
      channelId = ch.id;
      channelLabel = ch.name;
    }
  }

  const curr = aggregateMetrics(startDate, endDate, channelId);
  const prev = aggregateMetrics(prevStart, prevEnd, channelId);

  const currCac = curr.totalConversions > 0 ? curr.totalSpend / curr.totalConversions : 0;
  const prevCac = prev.totalConversions > 0 ? prev.totalSpend / prev.totalConversions : 0;
  const currRoi = curr.totalSpend > 0 ? curr.totalRevenue / curr.totalSpend : 0;
  const prevRoi = prev.totalSpend > 0 ? prev.totalRevenue / prev.totalSpend : 0;
  const currCvr = curr.totalClicks > 0 ? (curr.totalConversions / curr.totalClicks) * 100 : 0;
  const prevCvr = prev.totalClicks > 0 ? (prev.totalConversions / prev.totalClicks) * 100 : 0;

  const kpis: KpiResult = {
    period: label,
    cac: { value: round2(currCac), change: pctChange(currCac, prevCac), previousValue: round2(prevCac) },
    roi: { value: round2(currRoi), change: pctChange(currRoi, prevRoi), previousValue: round2(prevRoi) },
    totalSpend: { value: round2(curr.totalSpend), change: pctChange(curr.totalSpend, prev.totalSpend), previousValue: round2(prev.totalSpend) },
    conversionRate: { value: round2(currCvr), change: pctChange(currCvr, prevCvr), previousValue: round2(prevCvr) },
    totalClicks: { value: curr.totalClicks, change: pctChange(curr.totalClicks, prev.totalClicks), previousValue: prev.totalClicks },
    totalImpressions: { value: curr.totalImpressions, change: pctChange(curr.totalImpressions, prev.totalImpressions), previousValue: prev.totalImpressions },
  };

  const channelsSql = channelId
    ? `SELECT ch.name AS channel, ch.icon AS logo, ch.color, ch.platform,
         COALESCE(SUM(dm.spend), 0) AS spend, COALESCE(SUM(dm.clicks), 0) AS clicks,
         COALESCE(SUM(dm.impressions), 0) AS impressions, COALESCE(SUM(dm.conversions), 0) AS conversions
       FROM Channel ch
       LEFT JOIN Campaign ca ON ca.channelId = ch.id
       LEFT JOIN DailyMetric dm ON dm.campaignId = ca.id AND dm.date BETWEEN ? AND ?
       WHERE ch.id = ?
       GROUP BY ch.id`
    : `SELECT ch.name AS channel, ch.icon AS logo, ch.color, ch.platform,
         COALESCE(SUM(dm.spend), 0) AS spend, COALESCE(SUM(dm.clicks), 0) AS clicks,
         COALESCE(SUM(dm.impressions), 0) AS impressions, COALESCE(SUM(dm.conversions), 0) AS conversions
       FROM Channel ch
       LEFT JOIN Campaign ca ON ca.channelId = ch.id
       LEFT JOIN DailyMetric dm ON dm.campaignId = ca.id AND dm.date BETWEEN ? AND ?
       GROUP BY ch.id
       ORDER BY spend DESC`;
  const channelsParams = channelId ? [startDate, endDate, channelId] : [startDate, endDate];
  const channels: ChannelRow[] = db().prepare(channelsSql).all(...channelsParams).map((r: any) => ({
    channel: r.channel,
    spend: round2(r.spend),
    clicks: r.clicks,
    impressions: r.impressions,
    conversions: r.conversions,
    ctr: r.impressions > 0 ? round2((r.clicks / r.impressions) * 100) : 0,
    cpa: r.conversions > 0 ? round2(r.spend / r.conversions) : 0,
    color: r.color,
    logo: r.logo,
    url: platformUrls[r.platform] || "#",
  }));

  // Trend: last 30 days daily aggregates (anchored to latest available data)
  const trendStart = getAnchorDate();
  trendStart.setDate(trendStart.getDate() - 29);
  const trendSql = channelId
    ? `SELECT dm.date, COALESCE(SUM(dm.spend), 0) AS spend, COALESCE(SUM(dm.conversions), 0) AS conversions, COALESCE(SUM(dm.revenue), 0) AS revenue
       FROM DailyMetric dm JOIN Campaign ca ON dm.campaignId = ca.id
       WHERE dm.date BETWEEN ? AND ? AND ca.channelId = ?
       GROUP BY dm.date ORDER BY dm.date`
    : `SELECT date, COALESCE(SUM(spend), 0) AS spend, COALESCE(SUM(conversions), 0) AS conversions, COALESCE(SUM(revenue), 0) AS revenue
       FROM DailyMetric WHERE date BETWEEN ? AND ? GROUP BY date ORDER BY date`;
  const trendParams = channelId
    ? [trendStart.toISOString().split("T")[0], endDate, channelId]
    : [trendStart.toISOString().split("T")[0], endDate];
  const trend: TrendRow[] = db().prepare(trendSql).all(...trendParams).map((r: any) => ({
    date: r.date,
    cac: r.conversions > 0 ? round2(r.spend / r.conversions) : 0,
    roi: r.spend > 0 ? round2(r.revenue / r.spend) : 0,
    spend: round2(r.spend),
  }));

  return { kpis: { ...kpis, period: channelLabel ? `${channelLabel} — ${label}` : label }, channels, trend };
}

// ─── 2. get-channel-performance ─────────────────────────

export interface ChannelDetail {
  channel: string;
  icon: string;
  color: string;
  platform: string;
  monthlyBudget: number;
  summary: {
    spend: number;
    clicks: number;
    impressions: number;
    conversions: number;
    revenue: number;
    ctr: number;
    cpa: number;
    roas: number;
  };
  dailyBreakdown: Array<{
    date: string;
    spend: number;
    clicks: number;
    impressions: number;
    conversions: number;
    roas: number;
  }>;
  topCampaigns: Array<{
    id: string;
    name: string;
    spend: number;
    roas: number;
    conversions: number;
    status: string;
  }>;
}

export function getChannelPerformance(channelName: string, period: string = "last_month"): ChannelDetail | null {
  const { startDate, endDate } = periodToDateRange(period);

  const ch = db().prepare(`
    SELECT id, name, icon, color, platform, monthlyBudget
    FROM Channel
    WHERE LOWER(name) LIKE ? OR LOWER(platform) LIKE ?
    LIMIT 1
  `).get(`%${channelName.toLowerCase()}%`, `%${channelName.toLowerCase()}%`) as any;

  if (!ch) return null;

  const summary = db().prepare(`
    SELECT
      COALESCE(SUM(dm.spend), 0) AS spend,
      COALESCE(SUM(dm.clicks), 0) AS clicks,
      COALESCE(SUM(dm.impressions), 0) AS impressions,
      COALESCE(SUM(dm.conversions), 0) AS conversions,
      COALESCE(SUM(dm.revenue), 0) AS revenue
    FROM DailyMetric dm
    JOIN Campaign ca ON dm.campaignId = ca.id
    WHERE ca.channelId = ? AND dm.date BETWEEN ? AND ?
  `).get(ch.id, startDate, endDate) as any;

  const dailyBreakdown = db().prepare(`
    SELECT
      dm.date,
      COALESCE(SUM(dm.spend), 0) AS spend,
      COALESCE(SUM(dm.clicks), 0) AS clicks,
      COALESCE(SUM(dm.impressions), 0) AS impressions,
      COALESCE(SUM(dm.conversions), 0) AS conversions,
      CASE WHEN SUM(dm.spend) > 0 THEN SUM(dm.revenue) / SUM(dm.spend) ELSE 0 END AS roas
    FROM DailyMetric dm
    JOIN Campaign ca ON dm.campaignId = ca.id
    WHERE ca.channelId = ? AND dm.date BETWEEN ? AND ?
    GROUP BY dm.date
    ORDER BY dm.date
  `).all(ch.id, startDate, endDate).map((r: any) => ({
    date: r.date,
    spend: round2(r.spend),
    clicks: r.clicks,
    impressions: r.impressions,
    conversions: r.conversions,
    roas: round2(r.roas),
  }));

  const topCampaigns = db().prepare(`
    SELECT
      ca.id,
      ca.name,
      ca.status,
      COALESCE(SUM(dm.spend), 0) AS spend,
      CASE WHEN SUM(dm.spend) > 0 THEN SUM(dm.revenue) / SUM(dm.spend) ELSE 0 END AS roas,
      COALESCE(SUM(dm.conversions), 0) AS conversions
    FROM Campaign ca
    LEFT JOIN DailyMetric dm ON dm.campaignId = ca.id AND dm.date BETWEEN ? AND ?
    WHERE ca.channelId = ?
    GROUP BY ca.id
    ORDER BY spend DESC
    LIMIT 10
  `).all(startDate, endDate, ch.id).map((r: any) => ({
    id: r.id,
    name: r.name,
    spend: round2(r.spend),
    roas: round2(r.roas),
    conversions: r.conversions,
    status: r.status,
  }));

  return {
    channel: ch.name,
    icon: ch.icon,
    color: ch.color,
    platform: ch.platform,
    monthlyBudget: ch.monthlyBudget,
    summary: {
      spend: round2(summary.spend),
      clicks: summary.clicks,
      impressions: summary.impressions,
      conversions: summary.conversions,
      revenue: round2(summary.revenue),
      ctr: summary.impressions > 0 ? round2((summary.clicks / summary.impressions) * 100) : 0,
      cpa: summary.conversions > 0 ? round2(summary.spend / summary.conversions) : 0,
      roas: summary.spend > 0 ? round2(summary.revenue / summary.spend) : 0,
    },
    dailyBreakdown,
    topCampaigns,
  };
}

// ─── 3. compare-channels ────────────────────────────────

export interface ChannelComparison {
  period: string;
  channels: Array<{
    channel: string;
    icon: string;
    color: string;
    spend: number;
    conversions: number;
    roas: number;
    cpa: number;
    ctr: number;
    clicks: number;
    impressions: number;
  }>;
}

export function compareChannels(channelNames: string[], period: string = "last_month"): ChannelComparison {
  const { startDate, endDate, label } = periodToDateRange(period);

  const channels = channelNames.map((name) => {
    const ch = db().prepare(`
      SELECT id, name, icon, color FROM Channel
      WHERE LOWER(name) LIKE ? OR LOWER(platform) LIKE ?
      LIMIT 1
    `).get(`%${name.toLowerCase()}%`, `%${name.toLowerCase()}%`) as any;

    if (!ch) return { channel: name, icon: "❓", color: "#ccc", spend: 0, conversions: 0, roas: 0, cpa: 0, ctr: 0, clicks: 0, impressions: 0 };

    const m = db().prepare(`
      SELECT
        COALESCE(SUM(dm.spend), 0) AS spend,
        COALESCE(SUM(dm.clicks), 0) AS clicks,
        COALESCE(SUM(dm.impressions), 0) AS impressions,
        COALESCE(SUM(dm.conversions), 0) AS conversions,
        COALESCE(SUM(dm.revenue), 0) AS revenue
      FROM DailyMetric dm
      JOIN Campaign ca ON dm.campaignId = ca.id
      WHERE ca.channelId = ? AND dm.date BETWEEN ? AND ?
    `).get(ch.id, startDate, endDate) as any;

    return {
      channel: ch.name,
      icon: ch.icon,
      color: ch.color,
      spend: round2(m.spend),
      clicks: m.clicks,
      impressions: m.impressions,
      conversions: m.conversions,
      roas: m.spend > 0 ? round2(m.revenue / m.spend) : 0,
      cpa: m.conversions > 0 ? round2(m.spend / m.conversions) : 0,
      ctr: m.impressions > 0 ? round2((m.clicks / m.impressions) * 100) : 0,
    };
  });

  return { period: label, channels };
}

// ─── 4. get-campaign-list ───────────────────────────────

export interface CampaignListItem {
  id: string;
  name: string;
  channel: string;
  channelIcon: string;
  client: string;
  objective: string;
  status: string;
  totalBudget: number;
  spend: number;
  conversions: number;
  roas: number;
  cpa: number;
  startDate: string;
  endDate: string | null;
}

export function getCampaignList(filters?: {
  channel?: string;
  status?: string;
  client?: string;
  sortBy?: string;
  limit?: number;
  period?: string;
}): CampaignListItem[] {
  let where = "1=1";
  const params: any[] = [];
  let dateJoinClause = "";

  if (filters?.channel) {
    where += " AND (LOWER(ch.name) LIKE ? OR LOWER(ch.platform) LIKE ?)";
    params.push(`%${filters.channel.toLowerCase()}%`, `%${filters.channel.toLowerCase()}%`);
  }
  if (filters?.status) {
    where += " AND ca.status = ?";
    params.push(filters.status);
  }
  if (filters?.client) {
    where += " AND LOWER(cl.name) LIKE ?";
    params.push(`%${filters.client.toLowerCase()}%`);
  }

  // Add date filtering on DailyMetric if period is specified
  if (filters?.period) {
    const { startDate, endDate } = periodToDateRange(filters.period);
    dateJoinClause = ` AND dm.date BETWEEN '${startDate}' AND '${endDate}'`;
  }

  const sortCol = filters?.sortBy === "roas" ? "roas" : filters?.sortBy === "conversions" ? "conversions" : "spend";
  const limit = filters?.limit || 50;

  return db().prepare(`
    SELECT
      ca.id,
      ca.name,
      ch.name AS channel,
      ch.icon AS channelIcon,
      cl.name AS client,
      ca.objective,
      ca.status,
      ca.totalBudget,
      ca.startDate,
      ca.endDate,
      COALESCE(SUM(dm.spend), 0) AS spend,
      COALESCE(SUM(dm.conversions), 0) AS conversions,
      CASE WHEN SUM(dm.spend) > 0 THEN SUM(dm.revenue) / SUM(dm.spend) ELSE 0 END AS roas,
      CASE WHEN SUM(dm.conversions) > 0 THEN SUM(dm.spend) / SUM(dm.conversions) ELSE 0 END AS cpa
    FROM Campaign ca
    JOIN Channel ch ON ca.channelId = ch.id
    JOIN Client cl ON ca.clientId = cl.id
    LEFT JOIN DailyMetric dm ON dm.campaignId = ca.id${dateJoinClause}
    WHERE ${where}
    GROUP BY ca.id
    ORDER BY ${sortCol} DESC
    LIMIT ?
  `).all(...params, limit).map((r: any) => ({
    id: r.id,
    name: r.name,
    channel: r.channel,
    channelIcon: r.channelIcon,
    client: r.client,
    objective: r.objective,
    status: r.status,
    totalBudget: r.totalBudget,
    spend: round2(r.spend),
    conversions: r.conversions,
    roas: round2(r.roas),
    cpa: round2(r.cpa),
    startDate: r.startDate,
    endDate: r.endDate,
  }));
}

// ─── 5. get-campaign-detail ─────────────────────────────

export interface CampaignDetail {
  id: string;
  name: string;
  channel: string;
  channelIcon: string;
  client: string;
  objective: string;
  status: string;
  totalBudget: number;
  dailyBudget: number;
  startDate: string;
  endDate: string | null;
  targetAudience: string | null;
  summary: {
    spend: number;
    conversions: number;
    clicks: number;
    impressions: number;
    revenue: number;
    roas: number;
    cpa: number;
    ctr: number;
    budgetUtilization: number;
  };
  dailyMetrics: Array<{
    date: string;
    spend: number;
    clicks: number;
    conversions: number;
    roas: number;
  }>;
  adSets: Array<{
    id: string;
    name: string;
    status: string;
    budget: number;
    spend: number;
    conversions: number;
    roas: number;
  }>;
}

export function getCampaignDetail(campaignId: string): CampaignDetail | null {
  // Try exact ID match first
  let ca = db().prepare(`
    SELECT ca.*, ch.name AS channelName, ch.icon AS channelIcon, cl.name AS clientName
    FROM Campaign ca
    JOIN Channel ch ON ca.channelId = ch.id
    JOIN Client cl ON ca.clientId = cl.id
    WHERE ca.id = ?
    LIMIT 1
  `).get(campaignId) as any;

  // Fuzzy name match: strip non-alphanumeric, match all words
  if (!ca) {
    const words = campaignId.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > 1);
    if (words.length > 0) {
      const rows = db().prepare(`
        SELECT ca.*, ch.name AS channelName, ch.icon AS channelIcon, cl.name AS clientName
        FROM Campaign ca
        JOIN Channel ch ON ca.channelId = ch.id
        JOIN Client cl ON ca.clientId = cl.id
      `).all() as any[];
      ca = rows.find(r => {
        const name = r.name.toLowerCase().replace(/[^a-z0-9\s]/g, "");
        return words.every((w: string) => name.includes(w));
      });
    }
  }

  if (!ca) return null;

  const summary = db().prepare(`
    SELECT
      COALESCE(SUM(spend), 0) AS spend,
      COALESCE(SUM(clicks), 0) AS clicks,
      COALESCE(SUM(impressions), 0) AS impressions,
      COALESCE(SUM(conversions), 0) AS conversions,
      COALESCE(SUM(revenue), 0) AS revenue
    FROM DailyMetric
    WHERE campaignId = ?
  `).get(ca.id) as any;

  const dailyMetrics = db().prepare(`
    SELECT date, spend, clicks, conversions,
      CASE WHEN spend > 0 THEN revenue / spend ELSE 0 END AS roas
    FROM DailyMetric
    WHERE campaignId = ?
    ORDER BY date DESC
    LIMIT 30
  `).all(ca.id).map((r: any) => ({
    date: r.date,
    spend: round2(r.spend),
    clicks: r.clicks,
    conversions: r.conversions,
    roas: round2(r.roas),
  }));

  const adSets = db().prepare(`
    SELECT
      ast.id, ast.name, ast.status, ast.budget,
      COALESCE(SUM(dm.spend), 0) AS spend,
      COALESCE(SUM(dm.conversions), 0) AS conversions,
      CASE WHEN SUM(dm.spend) > 0 THEN SUM(dm.revenue) / SUM(dm.spend) ELSE 0 END AS roas
    FROM AdSet ast
    LEFT JOIN DailyMetric dm ON dm.adSetId = ast.id
    WHERE ast.campaignId = ?
    GROUP BY ast.id
    ORDER BY spend DESC
  `).all(ca.id).map((r: any) => ({
    id: r.id,
    name: r.name,
    status: r.status,
    budget: r.budget,
    spend: round2(r.spend),
    conversions: r.conversions,
    roas: round2(r.roas),
  }));

  return {
    id: ca.id,
    name: ca.name,
    channel: ca.channelName,
    channelIcon: ca.channelIcon,
    client: ca.clientName,
    objective: ca.objective,
    status: ca.status,
    totalBudget: ca.totalBudget,
    dailyBudget: ca.dailyBudget,
    startDate: ca.startDate,
    endDate: ca.endDate,
    targetAudience: ca.targetAudience,
    summary: {
      spend: round2(summary.spend),
      conversions: summary.conversions,
      clicks: summary.clicks,
      impressions: summary.impressions,
      revenue: round2(summary.revenue),
      roas: summary.spend > 0 ? round2(summary.revenue / summary.spend) : 0,
      cpa: summary.conversions > 0 ? round2(summary.spend / summary.conversions) : 0,
      ctr: summary.impressions > 0 ? round2((summary.clicks / summary.impressions) * 100) : 0,
      budgetUtilization: ca.totalBudget > 0 ? round2((summary.spend / ca.totalBudget) * 100) : 0,
    },
    dailyMetrics,
    adSets,
  };
}

// ─── 6. get-ad-performance ──────────────────────────────
// Backward compatible with existing View's drill-down (accepts channel name)

export function getAdPerformance(channelOrCampaign: string) {
  // Try channel match first (backward compat with existing View)
  const ch = db().prepare(`
    SELECT id, name, icon, color, platform FROM Channel
    WHERE LOWER(name) LIKE ? OR LOWER(platform) LIKE ?
    LIMIT 1
  `).get(`%${channelOrCampaign.toLowerCase()}%`, `%${channelOrCampaign.toLowerCase()}%`) as any;

  if (ch) {
    const m = db().prepare(`
      SELECT
        COALESCE(SUM(dm.spend), 0) AS spend,
        COALESCE(SUM(dm.clicks), 0) AS clicks,
        COALESCE(SUM(dm.impressions), 0) AS impressions,
        COALESCE(SUM(dm.conversions), 0) AS conversions
      FROM DailyMetric dm
      JOIN Campaign ca ON dm.campaignId = ca.id
      WHERE ca.channelId = ?
        AND dm.date >= date('now', '-30 days')
    `).get(ch.id) as any;

    return {
      channel: ch.name,
      spend: round2(m.spend),
      clicks: m.clicks,
      impressions: m.impressions,
      conversions: m.conversions,
      ctr: m.impressions > 0 ? round2((m.clicks / m.impressions) * 100) : 0,
      cpa: m.conversions > 0 ? round2(m.spend / m.conversions) : 0,
      color: ch.color,
      logo: ch.icon,
      url: platformUrls[ch.platform] || "#",
    };
  }

  // Try campaign match
  const ca = db().prepare(`SELECT id FROM Campaign WHERE id = ? OR LOWER(name) LIKE ? LIMIT 1`)
    .get(channelOrCampaign, `%${channelOrCampaign.toLowerCase()}%`) as any;

  if (ca) return getCampaignDetail(ca.id);

  return null;
}

// ─── 7. create-campaign ─────────────────────────────────

export function createCampaign(data: {
  name: string;
  channel: string;
  client: string;
  objective?: string;
  totalBudget: number;
  dailyBudget: number;
  startDate?: string;
  targetAudience?: string;
}): { success: boolean; id?: string; message: string } {
  const ch = db().prepare(`
    SELECT id FROM Channel WHERE LOWER(name) LIKE ? OR LOWER(platform) LIKE ? LIMIT 1
  `).get(`%${data.channel.toLowerCase()}%`, `%${data.channel.toLowerCase()}%`) as any;

  if (!ch) return { success: false, message: `Channel "${data.channel}" not found` };

  const cl = db().prepare(`SELECT id FROM Client WHERE LOWER(name) LIKE ? LIMIT 1`)
    .get(`%${data.client.toLowerCase()}%`) as any;

  if (!cl) return { success: false, message: `Client "${data.client}" not found` };

  const id = crypto.randomUUID();
  const start = data.startDate || new Date().toISOString().split("T")[0];

  db().prepare(`
    INSERT INTO Campaign (id, name, objective, status, channelId, clientId, totalBudget, dailyBudget, startDate, targetAudience, updatedAt)
    VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, datetime('now'))
  `).run(id, data.name, data.objective || "conversions", ch.id, cl.id, data.totalBudget, data.dailyBudget, start, data.targetAudience || null);

  return { success: true, id, message: `Campaign "${data.name}" created successfully (status: draft)` };
}

// ─── 8. update-campaign ─────────────────────────────────

export function updateCampaign(campaignId: string, updates: {
  status?: string;
  totalBudget?: number;
  dailyBudget?: number;
  endDate?: string;
  name?: string;
}): { success: boolean; message: string } {
  const ca = db().prepare(`SELECT id, name FROM Campaign WHERE id = ? OR LOWER(name) LIKE ? LIMIT 1`)
    .get(campaignId, `%${campaignId.toLowerCase()}%`) as any;

  if (!ca) return { success: false, message: `Campaign "${campaignId}" not found` };

  const sets: string[] = [];
  const params: any[] = [];

  if (updates.status) { sets.push("status = ?"); params.push(updates.status); }
  if (updates.totalBudget !== undefined) { sets.push("totalBudget = ?"); params.push(updates.totalBudget); }
  if (updates.dailyBudget !== undefined) { sets.push("dailyBudget = ?"); params.push(updates.dailyBudget); }
  if (updates.endDate) { sets.push("endDate = ?"); params.push(updates.endDate); }
  if (updates.name) { sets.push("name = ?"); params.push(updates.name); }

  if (sets.length === 0) return { success: false, message: "No updates provided" };

  sets.push("updatedAt = datetime('now')");
  params.push(ca.id);

  db().prepare(`UPDATE Campaign SET ${sets.join(", ")} WHERE id = ?`).run(...params);

  return { success: true, message: `Campaign "${ca.name}" updated: ${Object.keys(updates).join(", ")}` };
}

// ─── 9. get-budget-status ───────────────────────────────

export interface BudgetStatus {
  month: string;
  totalAllocated: number;
  totalSpent: number;
  totalRemaining: number;
  channels: Array<{
    channel: string;
    icon: string;
    color: string;
    allocated: number;
    spent: number;
    remaining: number;
    pacing: string;
    utilizationPct: number;
  }>;
  alerts: Array<{
    channel: string;
    type: string;
    message: string;
    severity: "critical" | "warning" | "info";
  }>;
}

export function getBudgetStatus(month?: string): BudgetStatus {
  const m = month || new Date().toISOString().slice(0, 7);

  const rows = db().prepare(`
    SELECT
      b.allocated, b.spent, b.remaining, b.pacing,
      ch.name AS channel, ch.icon, ch.color
    FROM Budget b
    JOIN Channel ch ON b.channelId = ch.id
    WHERE b.month = ?
    ORDER BY b.spent DESC
  `).all(m) as any[];

  const channels = rows.map((r: any) => ({
    channel: r.channel,
    icon: r.icon,
    color: r.color,
    allocated: r.allocated,
    spent: round2(r.spent),
    remaining: round2(r.remaining),
    pacing: r.pacing,
    utilizationPct: r.allocated > 0 ? round2((r.spent / r.allocated) * 100) : 0,
  }));

  const alerts: BudgetStatus["alerts"] = [];
  for (const ch of channels) {
    if (ch.pacing === "over_budget") {
      alerts.push({
        channel: ch.channel,
        type: "over_budget",
        message: `${ch.channel} is over budget: $${ch.spent.toLocaleString()} spent of $${ch.allocated.toLocaleString()} allocated (${ch.utilizationPct}%)`,
        severity: "critical",
      });
    } else if (ch.utilizationPct > 90) {
      alerts.push({
        channel: ch.channel,
        type: "near_limit",
        message: `${ch.channel} is at ${ch.utilizationPct}% of budget`,
        severity: "warning",
      });
    }
  }

  return {
    month: m,
    totalAllocated: channels.reduce((s, c) => s + c.allocated, 0),
    totalSpent: round2(channels.reduce((s, c) => s + c.spent, 0)),
    totalRemaining: round2(channels.reduce((s, c) => s + c.remaining, 0)),
    channels,
    alerts,
  };
}

// ─── 10. update-budget ──────────────────────────────────

export function updateBudget(channelName: string, newAllocated: number, month?: string): { success: boolean; message: string } {
  const m = month || new Date().toISOString().slice(0, 7);

  const ch = db().prepare(`SELECT id, name FROM Channel WHERE LOWER(name) LIKE ? OR LOWER(platform) LIKE ? LIMIT 1`)
    .get(`%${channelName.toLowerCase()}%`, `%${channelName.toLowerCase()}%`) as any;

  if (!ch) return { success: false, message: `Channel "${channelName}" not found` };

  const existing = db().prepare(`SELECT id, spent FROM Budget WHERE channelId = ? AND month = ? LIMIT 1`)
    .get(ch.id, m) as any;

  if (!existing) return { success: false, message: `No budget record for ${ch.name} in ${m}` };

  const remaining = newAllocated - existing.spent;
  const pacing = remaining < 0 ? "over_budget" : existing.spent / newAllocated > 0.85 ? "on_track" : "under_budget";

  db().prepare(`UPDATE Budget SET allocated = ?, remaining = ?, pacing = ?, updatedAt = datetime('now') WHERE id = ?`)
    .run(newAllocated, round2(remaining), pacing, existing.id);

  return { success: true, message: `Budget for ${ch.name} in ${m} updated to $${newAllocated.toLocaleString()}` };
}

// ─── 11. get-alerts ─────────────────────────────────────

export interface Alert {
  id: string;
  type: "budget_overspend" | "low_roas" | "declining_ctr" | "overdue_task" | "campaign_anomaly";
  severity: "critical" | "warning" | "info";
  title: string;
  message: string;
  entity: string;
  entityId: string;
  timestamp: string;
}

export function getAlerts(): Alert[] {
  const alerts: Alert[] = [];
  const now = new Date().toISOString().split("T")[0];

  // 1. Budget overspend alerts
  const budgetAlerts = db().prepare(`
    SELECT b.*, ch.name, ch.icon
    FROM Budget b
    JOIN Channel ch ON b.channelId = ch.id
    WHERE b.month = ? AND b.pacing = 'over_budget'
  `).all(now.slice(0, 7)) as any[];

  for (const ba of budgetAlerts) {
    alerts.push({
      id: `budget-${ba.id}`,
      type: "budget_overspend",
      severity: "critical",
      title: `${ba.name} Over Budget`,
      message: `${ba.name} has spent $${round2(ba.spent).toLocaleString()} against $${ba.allocated.toLocaleString()} allocated (${round2((ba.spent / ba.allocated) * 100)}% utilization)`,
      entity: ba.name,
      entityId: ba.channelId,
      timestamp: now,
    });
  }

  // 2. Low ROAS campaigns (< 1.5)
  const lowRoas = db().prepare(`
    SELECT ca.id, ca.name,
      CASE WHEN SUM(dm.spend) > 0 THEN SUM(dm.revenue) / SUM(dm.spend) ELSE 0 END AS roas,
      SUM(dm.spend) AS spend
    FROM Campaign ca
    JOIN DailyMetric dm ON dm.campaignId = ca.id
    WHERE ca.status = 'active' AND dm.date >= date('now', '-14 days')
    GROUP BY ca.id
    HAVING roas < 1.5 AND spend > 500
    ORDER BY roas ASC
    LIMIT 5
  `).all() as any[];

  for (const lr of lowRoas) {
    alerts.push({
      id: `roas-${lr.id}`,
      type: "low_roas",
      severity: "warning",
      title: `Low ROAS: ${lr.name}`,
      message: `Campaign "${lr.name}" has ROAS of ${round2(lr.roas)}x (below 1.5x threshold) with $${round2(lr.spend).toLocaleString()} spend in last 14 days`,
      entity: lr.name,
      entityId: lr.id,
      timestamp: now,
    });
  }

  // 3. Overdue tasks
  const overdue = db().prepare(`
    SELECT t.id, t.title, t.priority, t.dueDate, tm.name AS assignee
    FROM Task t
    LEFT JOIN TeamMember tm ON t.assigneeId = tm.id
    WHERE t.status NOT IN ('done') AND t.dueDate < ?
    ORDER BY t.dueDate ASC
  `).all(now) as any[];

  for (const ot of overdue) {
    alerts.push({
      id: `task-${ot.id}`,
      type: "overdue_task",
      severity: ot.priority === "critical" ? "critical" : "warning",
      title: `Overdue: ${ot.title}`,
      message: `Task "${ot.title}" was due ${ot.dueDate}${ot.assignee ? ` (assigned to ${ot.assignee})` : ""} — priority: ${ot.priority}`,
      entity: ot.title,
      entityId: ot.id,
      timestamp: now,
    });
  }

  // Sort: critical first, then warning, then info
  const severityOrder: Record<string, number> = { critical: 0, warning: 1, info: 2 };
  alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return alerts;
}

// ─── 12. export-report ──────────────────────────────────

export function exportReport(filters?: {
  type?: string;
  channel?: string;
  period?: string;
}): { reportName: string; data: any[]; rowCount: number; generatedAt: string } {
  const { startDate, endDate } = periodToDateRange(filters?.period || "last_month");

  let query = `
    SELECT
      dm.date,
      ch.name AS channel,
      ca.name AS campaign,
      ca.objective,
      ca.status,
      cl.name AS client,
      dm.spend,
      dm.impressions,
      dm.clicks,
      dm.conversions,
      dm.revenue,
      dm.ctr,
      dm.cpc,
      dm.cpa,
      dm.roas,
      dm.cpm
    FROM DailyMetric dm
    JOIN Campaign ca ON dm.campaignId = ca.id
    JOIN Channel ch ON ca.channelId = ch.id
    JOIN Client cl ON ca.clientId = cl.id
    WHERE dm.date BETWEEN ? AND ?
  `;
  const params: any[] = [startDate, endDate];

  if (filters?.channel) {
    query += " AND (LOWER(ch.name) LIKE ? OR LOWER(ch.platform) LIKE ?)";
    params.push(`%${filters.channel.toLowerCase()}%`, `%${filters.channel.toLowerCase()}%`);
  }

  query += " ORDER BY dm.date DESC, ch.name, ca.name LIMIT 1000";

  const data = db().prepare(query).all(...params);

  return {
    reportName: `Marketing Report — ${filters?.channel || "All Channels"} — ${startDate} to ${endDate}`,
    data,
    rowCount: data.length,
    generatedAt: new Date().toISOString(),
  };
}

// ─── 13. get-clients ──────────────────────────────────

export function getClients(): { clients: any[]; count: number } {
  const rows = db().prepare(`
    SELECT
      cl.id,
      cl.name,
      cl.industry,
      cl.tier,
      cl.monthlyRetainer,
      COUNT(ca.id) AS activeCampaigns,
      COALESCE(SUM(dm.spend), 0) AS totalSpend,
      COALESCE(SUM(dm.revenue), 0) AS totalRevenue,
      COALESCE(SUM(dm.conversions), 0) AS totalConversions
    FROM Client cl
    LEFT JOIN Campaign ca ON ca.clientId = cl.id
    LEFT JOIN DailyMetric dm ON dm.campaignId = ca.id
    GROUP BY cl.id, cl.name, cl.industry, cl.tier, cl.monthlyRetainer
    ORDER BY totalSpend DESC
  `).all();

  return {
    clients: rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      industry: r.industry,
      tier: r.tier,
      monthlyRetainer: r.monthlyRetainer,
      activeCampaigns: r.activeCampaigns,
      totalSpend: r.totalSpend,
      totalRevenue: r.totalRevenue,
      totalConversions: r.totalConversions,
      roi: r.totalSpend > 0 ? +(r.totalRevenue / r.totalSpend).toFixed(2) : 0,
    })),
    count: rows.length,
  };
}
