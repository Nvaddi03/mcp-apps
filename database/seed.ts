/**
 * Seed Script — Marketing Intelligence Platform
 * Creates tables + populates 180 days of realistic marketing data.
 *
 * Data story built in:
 *   - Google Search: consistently highest ROAS
 *   - Facebook: declining efficiency over time (triggers alerts)
 *   - TikTok: rising star with great early metrics
 *   - LinkedIn: high CPA but strong B2B quality
 *   - Instagram: steady mid-tier performer
 *   - X/Twitter: lowest spend, experimental
 *   - Weekend dips (~40% less clicks)
 *   - One campaign significantly over budget
 *
 * Run: tsx seed.ts
 */
import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "marketing.db");

// ── Deterministic random ─────────────────────────────────
let _seed = 42;
function rand(): number {
  _seed = (_seed * 16807 + 0) % 2147483647;
  return (_seed - 1) / 2147483646;
}
function randBetween(min: number, max: number): number {
  return min + rand() * (max - min);
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}
function uuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (rand() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ── Schema ───────────────────────────────────────────────
const SCHEMA = `
CREATE TABLE IF NOT EXISTS Channel (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  monthlyBudget REAL NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS Client (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  industry TEXT NOT NULL,
  tier TEXT NOT NULL,
  monthlyRetainer REAL NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ClientContact (
  id TEXT PRIMARY KEY,
  clientId TEXT NOT NULL REFERENCES Client(id),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Campaign (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  objective TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  channelId TEXT NOT NULL REFERENCES Channel(id),
  clientId TEXT NOT NULL REFERENCES Client(id),
  totalBudget REAL NOT NULL,
  dailyBudget REAL NOT NULL,
  startDate TEXT NOT NULL,
  endDate TEXT,
  targetAudience TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS AdSet (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  campaignId TEXT NOT NULL REFERENCES Campaign(id),
  status TEXT NOT NULL DEFAULT 'active',
  budget REAL NOT NULL,
  targeting TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS Creative (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  headline TEXT,
  adSetId TEXT NOT NULL REFERENCES AdSet(id),
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS DailyMetric (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  campaignId TEXT NOT NULL REFERENCES Campaign(id),
  adSetId TEXT REFERENCES AdSet(id),
  spend REAL NOT NULL,
  impressions INTEGER NOT NULL,
  clicks INTEGER NOT NULL,
  conversions INTEGER NOT NULL,
  revenue REAL NOT NULL,
  ctr REAL NOT NULL,
  cpc REAL NOT NULL,
  cpa REAL NOT NULL,
  roas REAL NOT NULL,
  cpm REAL NOT NULL,
  UNIQUE(date, campaignId, adSetId)
);

CREATE TABLE IF NOT EXISTS Budget (
  id TEXT PRIMARY KEY,
  month TEXT NOT NULL,
  channelId TEXT NOT NULL,
  allocated REAL NOT NULL,
  spent REAL NOT NULL,
  remaining REAL NOT NULL,
  pacing TEXT NOT NULL,
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS Team (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS TeamMember (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  title TEXT NOT NULL,
  teamId TEXT NOT NULL REFERENCES Team(id),
  avatar TEXT,
  capacity INTEGER NOT NULL DEFAULT 40
);

CREATE TABLE IF NOT EXISTS Project (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  startDate TEXT NOT NULL,
  endDate TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS Task (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo',
  priority TEXT NOT NULL DEFAULT 'medium',
  assigneeId TEXT REFERENCES TeamMember(id),
  projectId TEXT NOT NULL REFERENCES Project(id),
  dueDate TEXT,
  tags TEXT,
  estimatedHours REAL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS Report (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  parameters TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'csv',
  status TEXT NOT NULL DEFAULT 'ready',
  filePath TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

// ── Seed Data ────────────────────────────────────────────

function seed() {
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  // Drop all tables first for idempotent re-runs
  const tables = [
    "Report", "Task", "Project", "TeamMember", "Team",
    "Budget", "DailyMetric", "Creative", "AdSet", "Campaign",
    "ClientContact", "Client", "Channel",
  ];
  for (const t of tables) {
    db.exec(`DROP TABLE IF EXISTS ${t}`);
  }

  // Create schema
  db.exec(SCHEMA);

  // ── 1. Channels ──────────────────────────────────────
  const channels = [
    { id: uuid(), name: "Facebook Ads", platform: "meta", icon: "📘", color: "#1877F2", monthlyBudget: 85000 },
    { id: uuid(), name: "Google Ads", platform: "google", icon: "🔍", color: "#4285F4", monthlyBudget: 120000 },
    { id: uuid(), name: "LinkedIn Ads", platform: "linkedin", icon: "💼", color: "#0A66C2", monthlyBudget: 45000 },
    { id: uuid(), name: "TikTok Ads", platform: "tiktok", icon: "🎵", color: "#000000", monthlyBudget: 35000 },
    { id: uuid(), name: "Instagram Ads", platform: "instagram", icon: "📸", color: "#E4405F", monthlyBudget: 55000 },
    { id: uuid(), name: "X/Twitter Ads", platform: "twitter", icon: "🐦", color: "#1DA1F2", monthlyBudget: 20000 },
  ];
  const insertChannel = db.prepare(
    "INSERT INTO Channel (id, name, platform, icon, color, monthlyBudget) VALUES (?, ?, ?, ?, ?, ?)"
  );
  for (const ch of channels) {
    insertChannel.run(ch.id, ch.name, ch.platform, ch.icon, ch.color, ch.monthlyBudget);
  }

  // ── 2. Clients ───────────────────────────────────────
  const clients = [
    { id: uuid(), name: "Acme Corp", industry: "SaaS", tier: "Enterprise", monthlyRetainer: 25000 },
    { id: uuid(), name: "TechStart Inc", industry: "Technology", tier: "Mid-Market", monthlyRetainer: 12000 },
    { id: uuid(), name: "GlobalRetail", industry: "E-commerce", tier: "Enterprise", monthlyRetainer: 30000 },
    { id: uuid(), name: "FinanceFirst", industry: "Finance", tier: "Enterprise", monthlyRetainer: 28000 },
    { id: uuid(), name: "HealthPlus", industry: "Healthcare", tier: "Mid-Market", monthlyRetainer: 15000 },
    { id: uuid(), name: "EduLearn", industry: "Education", tier: "Startup", monthlyRetainer: 5000 },
    { id: uuid(), name: "FoodieApp", industry: "Food & Beverage", tier: "Startup", monthlyRetainer: 8000 },
    { id: uuid(), name: "TravelNow", industry: "Travel", tier: "Mid-Market", monthlyRetainer: 18000 },
    { id: uuid(), name: "AutoDrive", industry: "Automotive", tier: "Enterprise", monthlyRetainer: 35000 },
    { id: uuid(), name: "StyleHub", industry: "Fashion", tier: "Mid-Market", monthlyRetainer: 14000 },
    { id: uuid(), name: "GreenEnergy Co", industry: "Energy", tier: "Startup", monthlyRetainer: 6000 },
    { id: uuid(), name: "PetCare Plus", industry: "Pet Care", tier: "Startup", monthlyRetainer: 4000 },
  ];
  const insertClient = db.prepare(
    "INSERT INTO Client (id, name, industry, tier, monthlyRetainer) VALUES (?, ?, ?, ?, ?)"
  );
  for (const cl of clients) {
    insertClient.run(cl.id, cl.name, cl.industry, cl.tier, cl.monthlyRetainer);
  }

  // Client contacts
  const insertContact = db.prepare(
    "INSERT INTO ClientContact (id, clientId, name, email, role) VALUES (?, ?, ?, ?, ?)"
  );
  for (const cl of clients) {
    const firstName = cl.name.split(" ")[0].toLowerCase();
    insertContact.run(uuid(), cl.id, `${cl.name} Marketing Dir`, `marketing@${firstName}.com`, "Marketing Director");
    insertContact.run(uuid(), cl.id, `${cl.name} CMO`, `cmo@${firstName}.com`, "CMO");
  }

  // ── 3. Campaigns ─────────────────────────────────────
  const objectives = ["awareness", "conversions", "traffic", "leads"];
  const statuses = ["active", "active", "active", "active", "paused", "completed", "draft"];
  const audiences = [
    "18-34, Tech enthusiasts, US",
    "25-44, Business professionals, US/UK",
    "35-54, Decision makers, Global",
    "18-24, Gen Z, US",
    "25-44, Parents, US",
    "30-50, High income, US/EU",
    "18-34, Fashion lovers, US",
    "25-54, Homeowners, US",
  ];

  interface CampaignDef {
    name: string;
    channelIdx: number;
    clientIdx: number;
    objective: string;
    status: string;
    totalBudget: number;
    dailyBudget: number;
    daysAgo: number;
    // Channel-specific traits for metrics generation
    baseRoas: number;
    roasTrend: number; // positive = improving, negative = declining
    baseCpa: number;
    baseCtr: number;
  }

  const campaignDefs: CampaignDef[] = [
    // Facebook — 6 campaigns (declining efficiency story)
    { name: "FB Brand Awareness Q1", channelIdx: 0, clientIdx: 0, objective: "awareness", status: "active", totalBudget: 45000, dailyBudget: 500, daysAgo: 170, baseRoas: 2.8, roasTrend: -0.003, baseCpa: 52, baseCtr: 1.8 },
    { name: "FB Conversion Drive", channelIdx: 0, clientIdx: 2, objective: "conversions", status: "active", totalBudget: 60000, dailyBudget: 700, daysAgo: 150, baseRoas: 3.1, roasTrend: -0.004, baseCpa: 48, baseCtr: 2.1 },
    { name: "FB Lead Gen Finance", channelIdx: 0, clientIdx: 3, objective: "leads", status: "active", totalBudget: 30000, dailyBudget: 350, daysAgo: 120, baseRoas: 2.5, roasTrend: -0.002, baseCpa: 65, baseCtr: 1.5 },
    { name: "FB Retargeting Q2", channelIdx: 0, clientIdx: 1, objective: "conversions", status: "paused", totalBudget: 20000, dailyBudget: 250, daysAgo: 90, baseRoas: 3.5, roasTrend: -0.005, baseCpa: 38, baseCtr: 2.8 },
    { name: "FB Holiday Push", channelIdx: 0, clientIdx: 4, objective: "traffic", status: "completed", totalBudget: 25000, dailyBudget: 400, daysAgo: 60, baseRoas: 2.2, roasTrend: -0.003, baseCpa: 58, baseCtr: 1.6 },
    { name: "FB Video Awareness", channelIdx: 0, clientIdx: 7, objective: "awareness", status: "active", totalBudget: 35000, dailyBudget: 450, daysAgo: 100, baseRoas: 2.0, roasTrend: -0.004, baseCpa: 70, baseCtr: 1.2 },

    // Google — 7 campaigns (consistently best ROAS)
    { name: "Google Search - SaaS", channelIdx: 1, clientIdx: 0, objective: "conversions", status: "active", totalBudget: 80000, dailyBudget: 900, daysAgo: 180, baseRoas: 4.5, roasTrend: 0.003, baseCpa: 32, baseCtr: 3.8 },
    { name: "Google Search - Ecommerce", channelIdx: 1, clientIdx: 2, objective: "conversions", status: "active", totalBudget: 95000, dailyBudget: 1100, daysAgo: 180, baseRoas: 5.2, roasTrend: 0.002, baseCpa: 28, baseCtr: 4.2 },
    { name: "Google Display - Brand", channelIdx: 1, clientIdx: 8, objective: "awareness", status: "active", totalBudget: 40000, dailyBudget: 500, daysAgo: 150, baseRoas: 2.8, roasTrend: 0.001, baseCpa: 55, baseCtr: 0.8 },
    { name: "Google Shopping", channelIdx: 1, clientIdx: 2, objective: "conversions", status: "active", totalBudget: 70000, dailyBudget: 800, daysAgo: 160, baseRoas: 6.1, roasTrend: 0.004, baseCpa: 22, baseCtr: 3.2 },
    { name: "Google YouTube Ads", channelIdx: 1, clientIdx: 9, objective: "awareness", status: "active", totalBudget: 30000, dailyBudget: 350, daysAgo: 120, baseRoas: 2.1, roasTrend: 0.001, baseCpa: 60, baseCtr: 1.1 },
    { name: "Google Search - Finance", channelIdx: 1, clientIdx: 3, objective: "leads", status: "active", totalBudget: 55000, dailyBudget: 650, daysAgo: 140, baseRoas: 3.8, roasTrend: 0.002, baseCpa: 42, baseCtr: 3.5 },
    { name: "Google PMax - Travel", channelIdx: 1, clientIdx: 7, objective: "conversions", status: "draft", totalBudget: 45000, dailyBudget: 550, daysAgo: 10, baseRoas: 3.0, roasTrend: 0.002, baseCpa: 45, baseCtr: 2.5 },

    // LinkedIn — 5 campaigns (high CPA, B2B quality)
    { name: "LinkedIn B2B Lead Gen", channelIdx: 2, clientIdx: 0, objective: "leads", status: "active", totalBudget: 35000, dailyBudget: 400, daysAgo: 160, baseRoas: 2.2, roasTrend: 0.001, baseCpa: 85, baseCtr: 0.9 },
    { name: "LinkedIn Thought Leadership", channelIdx: 2, clientIdx: 3, objective: "awareness", status: "active", totalBudget: 20000, dailyBudget: 250, daysAgo: 130, baseRoas: 1.8, roasTrend: 0.001, baseCpa: 95, baseCtr: 0.7 },
    { name: "LinkedIn Sponsored Content", channelIdx: 2, clientIdx: 1, objective: "traffic", status: "active", totalBudget: 25000, dailyBudget: 300, daysAgo: 110, baseRoas: 2.0, roasTrend: 0.001, baseCpa: 78, baseCtr: 1.0 },
    { name: "LinkedIn InMail Campaign", channelIdx: 2, clientIdx: 4, objective: "leads", status: "paused", totalBudget: 15000, dailyBudget: 200, daysAgo: 80, baseRoas: 2.5, roasTrend: 0.002, baseCpa: 72, baseCtr: 1.2 },
    { name: "LinkedIn Recruiter Brand", channelIdx: 2, clientIdx: 8, objective: "awareness", status: "active", totalBudget: 18000, dailyBudget: 220, daysAgo: 100, baseRoas: 1.5, roasTrend: 0.000, baseCpa: 110, baseCtr: 0.6 },

    // TikTok — 5 campaigns (rising star)
    { name: "TikTok Viral Launch", channelIdx: 3, clientIdx: 6, objective: "awareness", status: "active", totalBudget: 25000, dailyBudget: 350, daysAgo: 90, baseRoas: 3.2, roasTrend: 0.008, baseCpa: 28, baseCtr: 2.5 },
    { name: "TikTok Gen Z Push", channelIdx: 3, clientIdx: 9, objective: "traffic", status: "active", totalBudget: 20000, dailyBudget: 280, daysAgo: 75, baseRoas: 2.8, roasTrend: 0.007, baseCpa: 32, baseCtr: 2.8 },
    { name: "TikTok Shop Integration", channelIdx: 3, clientIdx: 2, objective: "conversions", status: "active", totalBudget: 30000, dailyBudget: 400, daysAgo: 60, baseRoas: 3.5, roasTrend: 0.010, baseCpa: 25, baseCtr: 3.0 },
    { name: "TikTok Influencer Collab", channelIdx: 3, clientIdx: 6, objective: "awareness", status: "active", totalBudget: 15000, dailyBudget: 200, daysAgo: 45, baseRoas: 4.0, roasTrend: 0.006, baseCpa: 22, baseCtr: 3.5 },
    { name: "TikTok Pet Care Viral", channelIdx: 3, clientIdx: 11, objective: "awareness", status: "draft", totalBudget: 10000, dailyBudget: 150, daysAgo: 5, baseRoas: 3.0, roasTrend: 0.005, baseCpa: 30, baseCtr: 2.2 },

    // Instagram — 5 campaigns (steady performer)
    { name: "IG Stories - Fashion", channelIdx: 4, clientIdx: 9, objective: "traffic", status: "active", totalBudget: 40000, dailyBudget: 500, daysAgo: 150, baseRoas: 3.0, roasTrend: 0.001, baseCpa: 42, baseCtr: 2.0 },
    { name: "IG Reels - Food", channelIdx: 4, clientIdx: 6, objective: "awareness", status: "active", totalBudget: 28000, dailyBudget: 350, daysAgo: 120, baseRoas: 2.6, roasTrend: 0.002, baseCpa: 48, baseCtr: 1.8 },
    { name: "IG Shopping - Retail", channelIdx: 4, clientIdx: 2, objective: "conversions", status: "active", totalBudget: 50000, dailyBudget: 600, daysAgo: 140, baseRoas: 3.8, roasTrend: 0.002, baseCpa: 35, baseCtr: 2.2 },
    { name: "IG Carousel - Auto", channelIdx: 4, clientIdx: 8, objective: "leads", status: "paused", totalBudget: 22000, dailyBudget: 280, daysAgo: 100, baseRoas: 2.2, roasTrend: 0.001, baseCpa: 55, baseCtr: 1.5 },
    { name: "IG Brand Collab - Health", channelIdx: 4, clientIdx: 4, objective: "awareness", status: "active", totalBudget: 18000, dailyBudget: 230, daysAgo: 80, baseRoas: 2.0, roasTrend: 0.001, baseCpa: 62, baseCtr: 1.3 },

    // X/Twitter — 3 campaigns (experimental, lowest spend)
    { name: "X Brand Awareness", channelIdx: 5, clientIdx: 1, objective: "awareness", status: "active", totalBudget: 12000, dailyBudget: 150, daysAgo: 120, baseRoas: 1.8, roasTrend: 0.001, baseCpa: 75, baseCtr: 1.0 },
    { name: "X Trending Topic Push", channelIdx: 5, clientIdx: 10, objective: "traffic", status: "active", totalBudget: 8000, dailyBudget: 100, daysAgo: 90, baseRoas: 1.5, roasTrend: 0.000, baseCpa: 88, baseCtr: 0.8 },
    { name: "X Tech Community", channelIdx: 5, clientIdx: 1, objective: "traffic", status: "completed", totalBudget: 6000, dailyBudget: 80, daysAgo: 60, baseRoas: 1.6, roasTrend: 0.001, baseCpa: 80, baseCtr: 0.9 },
  ];

  const campaignIds: string[] = [];
  const insertCampaign = db.prepare(
    `INSERT INTO Campaign (id, name, objective, status, channelId, clientId, totalBudget, dailyBudget, startDate, endDate, targetAudience, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
  );

  const now = new Date();
  for (const def of campaignDefs) {
    const id = uuid();
    campaignIds.push(id);
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - def.daysAgo);
    const endDate = def.status === "completed"
      ? new Date(startDate.getTime() + 30 * 86400000).toISOString().split("T")[0]
      : null;
    insertCampaign.run(
      id, def.name, def.objective, def.status,
      channels[def.channelIdx].id, clients[def.clientIdx].id,
      def.totalBudget, def.dailyBudget,
      startDate.toISOString().split("T")[0],
      endDate,
      pick(audiences)
    );
  }

  // ── 4. Ad Sets ───────────────────────────────────────
  const adSetNames = [
    "Lookalike 1% - US", "Broad Interest - 25-44", "Retargeting - 7 day",
    "Custom Audience - Email", "Interest: Tech", "Interest: Business",
    "Geo: West Coast", "Geo: East Coast", "Demo: 18-34 Male",
    "Demo: 25-44 Female", "Keyword: Branded", "Keyword: Non-branded",
  ];
  const targetings = [
    '{"age":"18-34","interests":["technology","startups"],"geo":"US"}',
    '{"age":"25-44","interests":["business","marketing"],"geo":"US,UK"}',
    '{"age":"35-54","interests":["finance","investing"],"geo":"Global"}',
    '{"age":"18-24","interests":["social media","gaming"],"geo":"US"}',
    '{"type":"retargeting","window":"7d","source":"website"}',
    '{"type":"lookalike","seed":"purchasers","percent":1}',
  ];

  const adSetIds: string[] = [];
  const insertAdSet = db.prepare(
    "INSERT INTO AdSet (id, name, campaignId, status, budget, targeting) VALUES (?, ?, ?, ?, ?, ?)"
  );

  for (let ci = 0; ci < campaignIds.length; ci++) {
    const numAdSets = 2 + Math.floor(rand() * 3); // 2-4 ad sets per campaign
    for (let a = 0; a < numAdSets; a++) {
      const asId = uuid();
      adSetIds.push(asId);
      const adSetName = adSetNames[(ci * 3 + a) % adSetNames.length];
      const budget = campaignDefs[ci].dailyBudget * (0.3 + rand() * 0.4);
      insertAdSet.run(
        asId, adSetName, campaignIds[ci],
        campaignDefs[ci].status === "draft" ? "draft" : (rand() > 0.85 ? "paused" : "active"),
        Math.round(budget * 100) / 100,
        pick(targetings)
      );
    }
  }

  // ── 5. Creatives ─────────────────────────────────────
  const creativeTypes = ["image", "video", "carousel", "text"];
  const creativeNames = [
    "Product Demo 30s", "Testimonial - Customer A", "Lifestyle Shot",
    "Carousel - Features", "UGC Compilation", "Animated Banner",
    "Hero Image - Blue", "Hero Image - Red", "Story Template",
    "Before/After", "Infographic", "Promo Code Banner",
  ];
  const headlines = [
    "Transform Your Business Today", "See What's Possible",
    "Join 10,000+ Happy Customers", "Limited Time Offer",
    "The Future of Marketing", "Get Started Free",
    "Trusted by Industry Leaders", "Results You Can Measure",
  ];

  const insertCreative = db.prepare(
    "INSERT INTO Creative (id, name, type, headline, adSetId, status) VALUES (?, ?, ?, ?, ?, ?)"
  );
  for (const asId of adSetIds) {
    const numCreatives = 1 + Math.floor(rand() * 3); // 1-3 creatives per ad set
    for (let c = 0; c < numCreatives; c++) {
      insertCreative.run(
        uuid(),
        `${pick(creativeTypes).charAt(0).toUpperCase() + pick(creativeTypes).slice(1)} - ${pick(creativeNames)}`,
        pick(creativeTypes),
        pick(headlines),
        asId,
        rand() > 0.9 ? "paused" : "active"
      );
    }
  }

  // ── 6. Daily Metrics (180 days) ──────────────────────
  console.log("Generating daily metrics (this takes a moment)...");
  const insertMetric = db.prepare(
    `INSERT INTO DailyMetric (id, date, campaignId, adSetId, spend, impressions, clicks, conversions, revenue, ctr, cpc, cpa, roas, cpm)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertMany = db.transaction(() => {
    let metricCount = 0;
    for (let ci = 0; ci < campaignDefs.length; ci++) {
      const def = campaignDefs[ci];
      if (def.status === "draft") continue; // drafts have no metrics

      const campaignStart = new Date(now);
      campaignStart.setDate(campaignStart.getDate() - def.daysAgo);

      const campaignEnd = def.status === "completed"
        ? new Date(campaignStart.getTime() + 30 * 86400000)
        : now;

      for (let d = new Date(campaignStart); d <= campaignEnd; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split("T")[0];
        const dayOfWeek = d.getDay();
        const dayNumber = Math.floor((d.getTime() - campaignStart.getTime()) / 86400000);

        // Weekend factor (40% drop)
        const weekendFactor = (dayOfWeek === 0 || dayOfWeek === 6) ? 0.6 : 1.0;

        // Seasonal factor (holiday spike in Nov-Dec)
        const month = d.getMonth();
        const seasonFactor = (month === 10 || month === 11) ? 1.25 : 1.0;

        // ROAS trend over time
        const roasNow = def.baseRoas + def.roasTrend * dayNumber;
        const cpaNow = def.baseCpa * (1 - def.roasTrend * dayNumber * 0.05);
        const ctrNow = def.baseCtr * (1 + def.roasTrend * dayNumber * 0.02);

        // Daily campaign-level metrics
        const spend = def.dailyBudget * weekendFactor * seasonFactor * randBetween(0.85, 1.15);
        const impressions = Math.round(spend / (randBetween(3, 8)) * 1000);
        const clicks = Math.round(impressions * (ctrNow / 100) * randBetween(0.85, 1.15));
        const conversions = Math.max(1, Math.round(spend / cpaNow * randBetween(0.8, 1.2)));
        const revenue = spend * roasNow * randBetween(0.85, 1.15);

        const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
        const cpc = clicks > 0 ? spend / clicks : 0;
        const cpa = conversions > 0 ? spend / conversions : 0;
        const roas = spend > 0 ? revenue / spend : 0;
        const cpm = impressions > 0 ? (spend / impressions) * 1000 : 0;

        insertMetric.run(
          uuid(), dateStr, campaignIds[ci], null,
          Math.round(spend * 100) / 100,
          impressions, clicks, conversions,
          Math.round(revenue * 100) / 100,
          Math.round(ctr * 1000) / 1000,
          Math.round(cpc * 100) / 100,
          Math.round(cpa * 100) / 100,
          Math.round(roas * 1000) / 1000,
          Math.round(cpm * 100) / 100
        );
        metricCount++;
      }
    }
    console.log(`  → ${metricCount} daily metric rows inserted`);
  });

  insertMany();

  // ── 7. Budget records ────────────────────────────────
  const insertBudget = db.prepare(
    "INSERT INTO Budget (id, month, channelId, allocated, spent, remaining, pacing, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))"
  );
  const months = ["2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12",
                   "2026-01", "2026-02", "2026-03", "2026-04"];
  for (const m of months) {
    for (const ch of channels) {
      const allocated = ch.monthlyBudget;
      const spentRatio = m < "2026-04" ? randBetween(0.85, 1.15) : randBetween(0.3, 0.5);
      const spent = Math.round(allocated * spentRatio * 100) / 100;
      const remaining = Math.round((allocated - spent) * 100) / 100;
      // Facebook is over budget this month (story!)
      const pacing = ch.platform === "meta" && m === "2026-04"
        ? "over_budget"
        : (spent > allocated * 1.05 ? "over_budget" : (spent < allocated * 0.85 ? "under_budget" : "on_track"));
      insertBudget.run(uuid(), m, ch.id, allocated, spent, remaining, pacing);
    }
  }

  // ── 8. Teams ─────────────────────────────────────────
  const teams = [
    { id: uuid(), name: "Paid Social" },
    { id: uuid(), name: "Search & Display" },
    { id: uuid(), name: "Creative & Strategy" },
  ];
  const insertTeam = db.prepare("INSERT INTO Team (id, name) VALUES (?, ?)");
  for (const t of teams) insertTeam.run(t.id, t.name);

  // ── 9. Team Members ──────────────────────────────────
  const members = [
    // Paid Social
    { id: uuid(), name: "Sarah Chen", email: "sarah.chen@agency.com", role: "Media Buyer", title: "Senior Media Buyer", teamId: teams[0].id, avatar: "SC" },
    { id: uuid(), name: "Marcus Johnson", email: "marcus.j@agency.com", role: "Media Buyer", title: "Media Buyer", teamId: teams[0].id, avatar: "MJ" },
    { id: uuid(), name: "Priya Patel", email: "priya.p@agency.com", role: "Account Manager", title: "Account Director", teamId: teams[0].id, avatar: "PP" },
    { id: uuid(), name: "Jake Williams", email: "jake.w@agency.com", role: "Analyst", title: "Performance Analyst", teamId: teams[0].id, avatar: "JW" },
    { id: uuid(), name: "Lisa Wong", email: "lisa.w@agency.com", role: "VP", title: "VP, Paid Social", teamId: teams[0].id, avatar: "LW" },
    // Search & Display
    { id: uuid(), name: "Mike Torres", email: "mike.t@agency.com", role: "Media Buyer", title: "Senior Search Specialist", teamId: teams[1].id, avatar: "MT" },
    { id: uuid(), name: "Anna Kim", email: "anna.k@agency.com", role: "Media Buyer", title: "Display & Programmatic Lead", teamId: teams[1].id, avatar: "AK" },
    { id: uuid(), name: "David Brown", email: "david.b@agency.com", role: "Analyst", title: "Data Analyst", teamId: teams[1].id, avatar: "DB" },
    { id: uuid(), name: "Rachel Green", email: "rachel.g@agency.com", role: "Account Manager", title: "Senior Account Manager", teamId: teams[1].id, avatar: "RG" },
    { id: uuid(), name: "Tom Harris", email: "tom.h@agency.com", role: "VP", title: "VP, Search & Performance", teamId: teams[1].id, avatar: "TH" },
    // Creative & Strategy
    { id: uuid(), name: "Emma Davis", email: "emma.d@agency.com", role: "Creative Director", title: "Creative Director", teamId: teams[2].id, avatar: "ED" },
    { id: uuid(), name: "Carlos Rivera", email: "carlos.r@agency.com", role: "Designer", title: "Senior Designer", teamId: teams[2].id, avatar: "CR" },
    { id: uuid(), name: "Sophie Martin", email: "sophie.m@agency.com", role: "Strategist", title: "Strategy Lead", teamId: teams[2].id, avatar: "SM" },
    { id: uuid(), name: "Alex Turner", email: "alex.t@agency.com", role: "Content Creator", title: "Content Manager", teamId: teams[2].id, avatar: "AT" },
    { id: uuid(), name: "Nina Yamamoto", email: "nina.y@agency.com", role: "VP", title: "VP, Creative & Strategy", teamId: teams[2].id, avatar: "NY" },
  ];
  const insertMember = db.prepare(
    "INSERT INTO TeamMember (id, name, email, role, title, teamId, avatar, capacity) VALUES (?, ?, ?, ?, ?, ?, ?, 40)"
  );
  for (const m of members) {
    insertMember.run(m.id, m.name, m.email, m.role, m.title, m.teamId, m.avatar);
  }

  // ── 10. Projects ─────────────────────────────────────
  const projects = [
    { id: uuid(), name: "Q3 Campaign Overhaul", description: "Restructure all Q3 campaigns for better performance", status: "active", startDate: "2026-03-01", endDate: "2026-04-30" },
    { id: uuid(), name: "TikTok Channel Launch", description: "Launch and scale TikTok as a new advertising channel", status: "active", startDate: "2026-02-15", endDate: "2026-05-15" },
    { id: uuid(), name: "Holiday Campaign 2026", description: "Plan and prepare holiday season campaigns", status: "active", startDate: "2026-04-01", endDate: "2026-09-30" },
    { id: uuid(), name: "Client Reporting Automation", description: "Automate weekly and monthly client reports", status: "active", startDate: "2026-03-15", endDate: "2026-05-30" },
    { id: uuid(), name: "Creative Refresh - Q2", description: "Update all ad creatives across channels", status: "on_hold", startDate: "2026-04-01", endDate: "2026-06-30" },
  ];
  const insertProject = db.prepare(
    "INSERT INTO Project (id, name, description, status, startDate, endDate) VALUES (?, ?, ?, ?, ?, ?)"
  );
  for (const p of projects) {
    insertProject.run(p.id, p.name, p.description, p.status, p.startDate, p.endDate);
  }

  // ── 11. Tasks ────────────────────────────────────────
  const taskDefs = [
    // Q3 Campaign Overhaul tasks
    { title: "Audit current Facebook campaign structure", projectIdx: 0, assigneeIdx: 0, status: "done", priority: "high", est: 8, dueDate: "2026-03-15", tags: '["audit","facebook"]' },
    { title: "Restructure Google Search ad groups", projectIdx: 0, assigneeIdx: 5, status: "in_progress", priority: "high", est: 12, dueDate: "2026-04-10", tags: '["google","restructure"]' },
    { title: "Review LinkedIn B2B targeting strategy", projectIdx: 0, assigneeIdx: 2, status: "todo", priority: "medium", est: 6, dueDate: "2026-04-20", tags: '["linkedin","strategy"]' },
    { title: "Analyze Q2 conversion data across channels", projectIdx: 0, assigneeIdx: 3, status: "in_progress", priority: "high", est: 10, dueDate: "2026-04-12", tags: '["analysis","data"]' },
    { title: "Update campaign naming conventions", projectIdx: 0, assigneeIdx: 1, status: "review", priority: "low", est: 3, dueDate: "2026-04-08", tags: '["process"]' },
    { title: "Set up A/B tests for new ad copy", projectIdx: 0, assigneeIdx: 0, status: "todo", priority: "medium", est: 5, dueDate: "2026-04-25", tags: '["testing","creative"]' },
    { title: "Budget reallocation proposal for Q3", projectIdx: 0, assigneeIdx: 4, status: "todo", priority: "critical", est: 8, dueDate: "2026-04-18", tags: '["budget","strategy"]' },
    { title: "Present restructure plan to stakeholders", projectIdx: 0, assigneeIdx: 4, status: "todo", priority: "high", est: 4, dueDate: "2026-04-30", tags: '["presentation"]' },

    // TikTok Channel Launch tasks
    { title: "Research TikTok ad formats and best practices", projectIdx: 1, assigneeIdx: 12, status: "done", priority: "high", est: 6, dueDate: "2026-03-01", tags: '["research","tiktok"]' },
    { title: "Create TikTok-native creative templates", projectIdx: 1, assigneeIdx: 10, status: "done", priority: "high", est: 15, dueDate: "2026-03-15", tags: '["creative","tiktok"]' },
    { title: "Set up TikTok Ads Manager accounts", projectIdx: 1, assigneeIdx: 1, status: "done", priority: "high", est: 4, dueDate: "2026-03-10", tags: '["setup","tiktok"]' },
    { title: "Launch first TikTok test campaign", projectIdx: 1, assigneeIdx: 1, status: "in_progress", priority: "high", est: 8, dueDate: "2026-04-15", tags: '["launch","tiktok"]' },
    { title: "Analyze TikTok Week 1 performance", projectIdx: 1, assigneeIdx: 3, status: "todo", priority: "medium", est: 4, dueDate: "2026-04-22", tags: '["analysis","tiktok"]' },
    { title: "Scale TikTok budget based on results", projectIdx: 1, assigneeIdx: 4, status: "todo", priority: "medium", est: 3, dueDate: "2026-05-01", tags: '["budget","tiktok"]' },

    // Holiday Campaign 2026
    { title: "Draft holiday campaign strategy document", projectIdx: 2, assigneeIdx: 12, status: "in_progress", priority: "medium", est: 10, dueDate: "2026-04-30", tags: '["strategy","holiday"]' },
    { title: "Identify top-performing Q4 2025 creatives", projectIdx: 2, assigneeIdx: 7, status: "todo", priority: "low", est: 6, dueDate: "2026-05-15", tags: '["analysis","creative"]' },
    { title: "Negotiate publisher holiday rates", projectIdx: 2, assigneeIdx: 8, status: "todo", priority: "medium", est: 8, dueDate: "2026-06-01", tags: '["negotiation","budget"]' },
    { title: "Create holiday creative brief", projectIdx: 2, assigneeIdx: 10, status: "todo", priority: "low", est: 5, dueDate: "2026-05-30", tags: '["creative","holiday"]' },

    // Client Reporting Automation
    { title: "Document current reporting workflows", projectIdx: 3, assigneeIdx: 7, status: "done", priority: "high", est: 6, dueDate: "2026-03-25", tags: '["documentation","reporting"]' },
    { title: "Build weekly KPI report template", projectIdx: 3, assigneeIdx: 7, status: "in_progress", priority: "high", est: 12, dueDate: "2026-04-15", tags: '["template","reporting"]' },
    { title: "Automate data extraction from ad platforms", projectIdx: 3, assigneeIdx: 5, status: "in_progress", priority: "critical", est: 20, dueDate: "2026-04-20", tags: '["automation","data"]' },
    { title: "Set up scheduled email delivery for reports", projectIdx: 3, assigneeIdx: 7, status: "todo", priority: "medium", est: 8, dueDate: "2026-05-01", tags: '["automation","email"]' },
    { title: "Client UAT for new report format", projectIdx: 3, assigneeIdx: 8, status: "todo", priority: "medium", est: 4, dueDate: "2026-05-15", tags: '["testing","client"]' },

    // Creative Refresh
    { title: "Audit all current ad creatives", projectIdx: 4, assigneeIdx: 10, status: "todo", priority: "medium", est: 10, dueDate: "2026-04-15", tags: '["audit","creative"]' },
    { title: "Design new brand-aligned templates", projectIdx: 4, assigneeIdx: 11, status: "todo", priority: "medium", est: 15, dueDate: "2026-05-01", tags: '["design","creative"]' },
    { title: "Produce 5 new video ad variants", projectIdx: 4, assigneeIdx: 13, status: "todo", priority: "high", est: 20, dueDate: "2026-05-15", tags: '["video","creative"]' },
    { title: "A/B test new creatives vs old", projectIdx: 4, assigneeIdx: 0, status: "todo", priority: "medium", est: 8, dueDate: "2026-06-01", tags: '["testing","creative"]' },

    // Some overdue tasks for alert scenarios
    { title: "Fix Facebook pixel tracking issue", projectIdx: 0, assigneeIdx: 0, status: "in_progress", priority: "critical", est: 4, dueDate: "2026-04-05", tags: '["bug","facebook","urgent"]' },
    { title: "Submit Q1 performance report to Acme Corp", projectIdx: 3, assigneeIdx: 2, status: "todo", priority: "high", est: 3, dueDate: "2026-04-01", tags: '["reporting","client","overdue"]' },
    { title: "Renew LinkedIn Ads contract", projectIdx: 0, assigneeIdx: 8, status: "todo", priority: "critical", est: 2, dueDate: "2026-04-10", tags: '["contract","linkedin","overdue"]' },
  ];

  const insertTask = db.prepare(
    `INSERT INTO Task (id, title, description, status, priority, assigneeId, projectId, dueDate, tags, estimatedHours, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
  );
  for (const t of taskDefs) {
    insertTask.run(
      uuid(), t.title, `Task: ${t.title}`, t.status, t.priority,
      members[t.assigneeIdx].id, projects[t.projectIdx].id,
      t.dueDate, t.tags, t.est
    );
  }

  // ── 12. Reports ──────────────────────────────────────
  const reports = [
    { name: "Monthly ROI Report - Mar 2026", type: "kpi_summary", params: '{"month":"2026-03","metrics":["roi","roas","cac"]}' },
    { name: "Channel Performance - Q1 2026", type: "channel_report", params: '{"quarter":"Q1-2026","channels":"all"}' },
    { name: "Facebook Ads Deep Dive - Mar 2026", type: "campaign_report", params: '{"channel":"facebook","month":"2026-03"}' },
    { name: "Google Ads Performance - Q1 2026", type: "campaign_report", params: '{"channel":"google","quarter":"Q1-2026"}' },
    { name: "Client Report - Acme Corp", type: "campaign_report", params: '{"client":"Acme Corp","month":"2026-03"}' },
    { name: "Weekly KPI Summary - Week 15", type: "kpi_summary", params: '{"week":"2026-W15"}' },
    { name: "TikTok Launch Analysis", type: "channel_report", params: '{"channel":"tiktok","period":"launch_to_date"}' },
    { name: "Budget Pacing Report - Apr 2026", type: "kpi_summary", params: '{"month":"2026-04","focus":"budget_pacing"}' },
    { name: "Creative Performance Analysis", type: "campaign_report", params: '{"focus":"creatives","period":"last_30_days"}' },
    { name: "Executive Summary - Q1 2026", type: "kpi_summary", params: '{"quarter":"Q1-2026","audience":"executive"}' },
  ];
  const insertReport = db.prepare(
    "INSERT INTO Report (id, name, type, parameters, format, status) VALUES (?, ?, ?, ?, 'csv', 'ready')"
  );
  for (const r of reports) {
    insertReport.run(uuid(), r.name, r.type, r.params);
  }

  // ── Summary ──────────────────────────────────────────
  const counts = {
    channels: db.prepare("SELECT COUNT(*) as c FROM Channel").get() as { c: number },
    clients: db.prepare("SELECT COUNT(*) as c FROM Client").get() as { c: number },
    contacts: db.prepare("SELECT COUNT(*) as c FROM ClientContact").get() as { c: number },
    campaigns: db.prepare("SELECT COUNT(*) as c FROM Campaign").get() as { c: number },
    adSets: db.prepare("SELECT COUNT(*) as c FROM AdSet").get() as { c: number },
    creatives: db.prepare("SELECT COUNT(*) as c FROM Creative").get() as { c: number },
    metrics: db.prepare("SELECT COUNT(*) as c FROM DailyMetric").get() as { c: number },
    budgets: db.prepare("SELECT COUNT(*) as c FROM Budget").get() as { c: number },
    teams: db.prepare("SELECT COUNT(*) as c FROM Team").get() as { c: number },
    members: db.prepare("SELECT COUNT(*) as c FROM TeamMember").get() as { c: number },
    projects: db.prepare("SELECT COUNT(*) as c FROM Project").get() as { c: number },
    tasks: db.prepare("SELECT COUNT(*) as c FROM Task").get() as { c: number },
    reports: db.prepare("SELECT COUNT(*) as c FROM Report").get() as { c: number },
  };

  console.log("\n✅ Database seeded successfully!");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`  📺 Channels:      ${counts.channels.c}`);
  console.log(`  🏢 Clients:       ${counts.clients.c}`);
  console.log(`  👤 Contacts:      ${counts.contacts.c}`);
  console.log(`  📢 Campaigns:     ${counts.campaigns.c}`);
  console.log(`  🎯 Ad Sets:       ${counts.adSets.c}`);
  console.log(`  🎨 Creatives:     ${counts.creatives.c}`);
  console.log(`  📊 Daily Metrics: ${counts.metrics.c}`);
  console.log(`  💰 Budgets:       ${counts.budgets.c}`);
  console.log(`  👥 Teams:         ${counts.teams.c}`);
  console.log(`  🧑 Team Members:  ${counts.members.c}`);
  console.log(`  📁 Projects:      ${counts.projects.c}`);
  console.log(`  ✅ Tasks:         ${counts.tasks.c}`);
  console.log(`  📄 Reports:       ${counts.reports.c}`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  const total = Object.values(counts).reduce((sum, v) => sum + v.c, 0);
  console.log(`  Total rows:       ${total}`);
  console.log(`\n  Database: ${DB_PATH}`);

  db.close();
}

seed();
