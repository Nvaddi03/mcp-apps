# 🏢 Marketing Intelligence Platform — Enterprise POC Plan (v3)

> **Company Context:** We are the **#1 global marketing agency** managing **$500M+ in annual ad spend** across **200+ clients**, **50+ team members**, **6 channels** (Meta, Google, LinkedIn, TikTok, Instagram, X/Twitter), and **thousands of active campaigns**. Every role — Media Buyers, Account Managers, Creative Directors, Analysts, Strategy VPs, C-Suite — needs fast access to different slices of the same data. This platform replaces **10+ dashboards** with **one conversational AI interface**.

---

## 📋 Executive Summary

| Item | Detail |
|:-----|:-------|
| **What** | Convert existing Marketing Dashboard into an MCP (Model Context Protocol) App |
| **Why** | Enable AI-powered conversational access to business metrics and actions |
| **How** | MCP app acts as an AI interface layer between users and enterprise data |
| **Database** | **SQLite** — zero infrastructure, file-based, runs instantly on any machine |
| **Auth** | **None for POC** — direct access, no login screen, no JWT overhead |
| **AI Routing** | Enhanced keyword matching → LLM routing (optional OpenAI upgrade path) |
| **Result** | Users type natural language → get interactive dashboards, data, and actions |

### What This Replaces

| Today (Pain) | Tomorrow (MCP Platform) |
|:-------------|:------------------------|
| Open Google Analytics, apply filters, export CSV | *"Show me website traffic for last month"* |
| Log into Meta Ads Manager, navigate to campaign | *"How is our Facebook Brand Awareness campaign doing?"* |
| Open spreadsheet, calculate CAC manually | *"What was our CAC last week?"* |
| Switch to project tool, find task, update status | *"Mark the Q3 strategy review as done"* |
| Open 5 tabs to compare channel performance | *"Compare ROI across all channels this quarter"* |
| Schedule meeting to discuss budget allocation | *"Which campaigns are over budget? Reallocate."* |
| Wait for analyst to build weekly report | *"Export monthly ROI report as PDF"* |

---

## 🎯 What Leadership Needs to See in the POC

| # | Demo Moment | What They See | Wow Factor |
|:--|:------------|:--------------|:-----------|
| 1 | Employee opens app | Clean, professional chat interface — no login friction | "Zero onboarding" |
| 2 | *"What was our CAC last week?"* | KPI dashboard appears with CAC card highlighted, trend chart, channel breakdown | "It understands business questions" |
| 3 | *"Show top-performing campaigns"* | Sortable campaign table with spend, ROAS, conversions, status badges | "Real data, not mock" |
| 4 | Clicks a channel card | Drill-down detail with daily breakdown, ad set performance, creative analysis | "Interactive, not static" |
| 5 | *"Compare Google vs Facebook last month"* | Side-by-side comparison chart: spend, ROAS, CPA, conversions | "It composes data on demand" |
| 6 | *"Which campaigns are over budget?"* | Alert cards with red/yellow status, action buttons | "Proactive intelligence" |
| 7 | *"Summarize ad performance trend"* | Multi-metric trend chart (CAC, ROI, Spend over 30 days) | "Time-series analysis" |
| 8 | *"Create a task: Review Q3 Facebook strategy"* | Task created → Kanban board updates in real-time | "Actions, not just data" |
| 9 | *"Show me team workload"* | Team capacity chart — who's overloaded, who has bandwidth | "Operational visibility" |
| 10 | *"Export monthly ROI report"* | CSV download triggers with formatted data | "Enterprise workflow" |

---

## 🏗️ Architecture

### Design Principles
- **No Docker required** — SQLite file lives in the project, `npm run dev` and you're running
- **No authentication** — POC focuses on functionality, not login screens
- **No separate backend service** — MCP servers query SQLite directly via Prisma (simpler stack)
- **Production upgrade path** — SQLite → PostgreSQL, add auth later, same MCP tools

### Architecture Diagram

```
┌──────────────────────────────────────────────────────────────┐
│                    CHAT HOST (React + Vite)                  │
│                    http://localhost:5173                      │
│                                                              │
│  ┌───────────────────────────────────────────────────────┐   │
│  │  💬 Conversational Interface                          │   │
│  │                                                       │   │
│  │  User: "What was our CAC last week?"                  │   │
│  │  Bot:  "CAC last week was $38.20, down 12% from..."  │   │
│  │        ┌──────────────────────────────────────┐       │   │
│  │        │  📊 Interactive KPI Dashboard (iframe) │       │   │
│  │        │  Charts · Cards · Drill-downs         │       │   │
│  │        └──────────────────────────────────────┘       │   │
│  │                                                       │   │
│  │  User: "Compare Google vs Facebook"                   │   │
│  │  Bot:  "Here's the side-by-side comparison..."        │   │
│  │        ┌──────────────────────────────────────┐       │   │
│  │        │  📈 Channel Comparison View (iframe)  │       │   │
│  │        └──────────────────────────────────────┘       │   │
│  └───────────────────────────────────────────────────────┘   │
│                                                              │
│  Intent Router (keyword → tool matching)                     │
│  AppBridge Manager (iframe ↔ host postMessage)               │
│  MCP Client (JSON-RPC over HTTP)                             │
└──────────────────┬───────────────────────────────────────────┘
                   │  JSON-RPC / Streamable HTTP
     ┌─────────────┼─────────────┐
     │             │             │
┌────▼───────┐ ┌───▼────────┐ ┌──▼──────────┐
│ Campaign   │ │ Analytics  │ │ Team &      │
│ Manager    │ │ Dashboard  │ │ Projects    │
│ :3001      │ │ :3002      │ │ :3003       │
│            │ │            │ │             │
│ 12 Tools   │ │ 8 Tools    │ │ 10 Tools    │
│ 3 Views    │ │ 3 Views    │ │ 3 Views     │
└────┬───────┘ └───┬────────┘ └──┬──────────┘
     │             │             │
     └─────────────┼─────────────┘
                   │
          ┌────────▼────────┐
          │    Prisma ORM   │
          │  (Shared Client) │
          └────────┬────────┘
                   │
          ┌────────▼────────┐
          │  SQLite Database │
          │  marketing.db   │
          │                 │
          │  15 tables      │
          │  180 days data  │
          │  30+ campaigns  │
          │  6 channels     │
          │  200+ clients   │
          │  50K+ metrics   │
          └─────────────────┘
```

### Key Design Decision: No Separate Backend API

Instead of `MCP Server → Backend API → Database`, we go:

```
MCP Server → Prisma ORM → SQLite (direct)
```

**Why:** For a local POC, a separate API service adds complexity without value. Each MCP server imports a shared Prisma client and queries the DB directly. When you go to production, you swap `import { db } from "@shared/db"` with `fetch("https://api.company.com/...")` — the MCP tool definitions don't change.

---

## 🗄️ Database Design (SQLite + Prisma)

### Why SQLite for POC
- ✅ **Zero setup** — no Docker, no install, no credentials
- ✅ **File-based** — just a `marketing.db` file in the project
- ✅ **Prisma supports it** — same schema, swap `provider = "sqlite"` → `"postgresql"` later
- ✅ **Fast** — handles 50K+ rows instantly for a demo
- ✅ **Portable** — check it into git, share with anyone

### Schema (15 Tables)

```prisma
// ─── prisma/schema.prisma ─────────────────────────────────

datasource db {
  provider = "sqlite"
  url      = "file:./marketing.db"
}

generator client {
  provider = "prisma-client-js"
}

// ═══════════════════════════════════════════════════════════
// CORE MARKETING DATA
// ═══════════════════════════════════════════════════════════

model Channel {
  id         String     @id @default(uuid())
  name       String     @unique   // "Facebook Ads", "Google Ads", etc.
  platform   String                // "meta", "google", "linkedin", "tiktok", "instagram", "twitter"
  icon       String                // Emoji: "📘", "🔍", etc.
  color      String                // Hex: "#1877F2"
  monthlyBudget  Float             // Total monthly budget for this channel
  campaigns  Campaign[]
  createdAt  DateTime   @default(now())
}

model Client {
  id         String     @id @default(uuid())
  name       String                // "Acme Corp", "TechStart Inc."
  industry   String                // "SaaS", "E-commerce", "Finance"
  tier       String                // "Enterprise", "Mid-Market", "Startup"
  monthlyRetainer Float            // Monthly retainer fee
  campaigns  Campaign[]
  contacts   ClientContact[]
  createdAt  DateTime   @default(now())
}

model ClientContact {
  id         String   @id @default(uuid())
  client     Client   @relation(fields: [clientId], references: [id])
  clientId   String
  name       String
  email      String
  role       String               // "Marketing Director", "CMO"
}

model Campaign {
  id          String         @id @default(uuid())
  name        String                  // "Brand Awareness Q3 2025"
  objective   String                  // "awareness", "conversions", "traffic", "leads"
  status      String         @default("active")  // "active", "paused", "completed", "draft"
  channel     Channel        @relation(fields: [channelId], references: [id])
  channelId   String
  client      Client         @relation(fields: [clientId], references: [id])
  clientId    String
  totalBudget Float                   // Total campaign budget
  dailyBudget Float                   // Daily spend cap
  startDate   DateTime
  endDate     DateTime?
  targetAudience String?              // "25-44, Tech, US"
  adSets      AdSet[]
  dailyMetrics DailyMetric[]
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt
}

model AdSet {
  id           String       @id @default(uuid())
  name         String                // "Lookalike 1% - US"
  campaign     Campaign     @relation(fields: [campaignId], references: [id])
  campaignId   String
  status       String       @default("active")
  budget       Float
  targeting    String?               // JSON string: demographics, interests
  creatives    Creative[]
  dailyMetrics DailyMetric[]
  createdAt    DateTime     @default(now())
}

model Creative {
  id         String   @id @default(uuid())
  name       String              // "Video - Product Demo 30s"
  type       String              // "image", "video", "carousel", "text"
  headline   String?
  adSet      AdSet    @relation(fields: [adSetId], references: [id])
  adSetId    String
  status     String   @default("active")
}

model DailyMetric {
  id           String    @id @default(uuid())
  date         DateTime
  campaign     Campaign  @relation(fields: [campaignId], references: [id])
  campaignId   String
  adSet        AdSet?    @relation(fields: [adSetId], references: [id])
  adSetId      String?
  // Core metrics
  spend        Float
  impressions  Int
  clicks       Int
  conversions  Int
  revenue      Float
  // Calculated metrics (stored for query speed)
  ctr          Float              // clicks / impressions * 100
  cpc          Float              // spend / clicks
  cpa          Float              // spend / conversions
  roas         Float              // revenue / spend
  cpm          Float              // (spend / impressions) * 1000

  @@unique([date, campaignId, adSetId])
}

// ═══════════════════════════════════════════════════════════
// BUDGET & FINANCIAL
// ═══════════════════════════════════════════════════════════

model Budget {
  id           String   @id @default(uuid())
  month        String              // "2025-10"
  channelId    String
  allocated    Float               // Planned budget
  spent        Float               // Actual spend to date
  remaining    Float               // allocated - spent
  pacing       String              // "on_track", "over_budget", "under_budget"
  updatedAt    DateTime @updatedAt
}

// ═══════════════════════════════════════════════════════════
// TEAM & WORKFLOW
// ═══════════════════════════════════════════════════════════

model Team {
  id        String    @id @default(uuid())
  name      String               // "Paid Social", "Search", "Creative"
  members   TeamMember[]
}

model TeamMember {
  id         String   @id @default(uuid())
  name       String              // "Sarah Chen"
  email      String   @unique
  role       String              // "Media Buyer", "Account Manager", "Analyst", "VP"
  title      String              // "Senior Media Buyer"
  team       Team     @relation(fields: [teamId], references: [id])
  teamId     String
  avatar     String?             // Initials or URL
  tasks      Task[]
  capacity   Int      @default(40) // hours per week
}

model Project {
  id          String   @id @default(uuid())
  name        String              // "Q3 Campaign Overhaul"
  description String?
  status      String   @default("active") // "active", "completed", "on_hold"
  startDate   DateTime
  endDate     DateTime?
  tasks       Task[]
  createdAt   DateTime @default(now())
}

model Task {
  id          String     @id @default(uuid())
  title       String
  description String?
  status      String     @default("todo")     // "todo", "in_progress", "review", "done"
  priority    String     @default("medium")   // "low", "medium", "high", "critical"
  assignee    TeamMember? @relation(fields: [assigneeId], references: [id])
  assigneeId  String?
  project     Project    @relation(fields: [projectId], references: [id])
  projectId   String
  dueDate     DateTime?
  tags        String?              // JSON array: ["budget", "creative"]
  estimatedHours Float?
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt
}

// ═══════════════════════════════════════════════════════════
// REPORTS & EXPORTS
// ═══════════════════════════════════════════════════════════

model Report {
  id         String   @id @default(uuid())
  name       String              // "Monthly ROI Report - Oct 2025"
  type       String              // "kpi_summary", "channel_report", "campaign_report"
  parameters String              // JSON: filters, date range, etc.
  format     String   @default("csv")  // "csv", "pdf", "json"
  status     String   @default("ready") // "generating", "ready", "failed"
  filePath   String?
  createdAt  DateTime @default(now())
}
```

### Seed Data Strategy (180 Days, Realistic Patterns)

The seed script generates **a compelling data story** for the demo:

```
Seed Data Summary:
├── 6 Channels (Facebook, Google, LinkedIn, TikTok, Instagram, X)
├── 12 Clients (mix of Enterprise, Mid-Market, Startup)
├── 35 Campaigns (various objectives, statuses)
├── 80+ Ad Sets (with targeting descriptions)
├── 150+ Creatives (image, video, carousel)
├── 50,000+ Daily Metric rows (180 days × campaigns × ad sets)
├── 72 Budget records (6 channels × 12 months)
├── 3 Teams (Paid Social, Search & Display, Creative & Strategy)
├── 15 Team Members (across all roles)
├── 5 Projects with 40+ Tasks
├── 10 Pre-built Reports
│
├── Data Patterns:
│   ├── Weekday/weekend seasonality (clicks drop 40% on weekends)
│   ├── Gradual ROAS improvement trend (optimization working)
│   ├── Facebook showing declining efficiency (triggers alert)
│   ├── TikTok as rising star (new channel, great metrics)
│   ├── One campaign significantly over budget (alert scenario)
│   ├── Holiday spike in November-December
│   ├── LinkedIn high CPA but best B2B conversion quality
│   └── Google Search consistently highest ROAS
```

---

## 🔧 Complete MCP Tool Catalog (30 Tools)

### MCP Server 1: Campaign Manager (Port 3001) — 12 Tools

| # | Tool | Description | MCP Type | UI View? | Example Query |
|:--|:-----|:------------|:---------|:---------|:--------------|
| 1 | `get-marketing-kpis` | Company-wide KPI dashboard with CAC, ROI, ROAS, Spend, Clicks, Impressions, Conversion Rate | Resource + Tool | ✅ KPI Dashboard | *"What was our CAC last week?"* |
| 2 | `get-channel-performance` | Deep dive into a single channel — daily breakdown, top campaigns, ad set performance | Tool | ✅ Channel Detail | *"How is Facebook performing?"* |
| 3 | `compare-channels` | Side-by-side comparison of 2+ channels: spend, ROAS, CPA, conversions over time | Tool | ✅ Comparison Charts | *"Compare Google vs Facebook last month"* |
| 4 | `get-campaign-list` | List all campaigns with filters (channel, status, client, date range) — sortable table | Tool | ✅ Campaign Table | *"Show top-performing campaigns"* |
| 5 | `get-campaign-detail` | Single campaign deep dive — daily metrics, ad sets, creatives, budget pacing | Tool | ✅ Campaign Detail | *"Drill into the Brand Awareness Q3 campaign"* |
| 6 | `get-ad-performance` | Ad set and creative level performance for a campaign | Tool | ❌ JSON data | *"Which ad set is performing best?"* |
| 7 | `create-campaign` | Create a new campaign (name, channel, client, budget, dates, objective) | Tool | ❌ Confirmation | *"Create a new Google Search campaign for Acme Corp"* |
| 8 | `update-campaign` | Update campaign status, budget, or dates | Tool | ❌ Confirmation | *"Pause the LinkedIn Lead Gen campaign"* |
| 9 | `get-budget-status` | Budget pacing across all channels — allocated vs spent, over/under alerts | Tool | ✅ Budget Cards | *"Which campaigns are over budget?"* |
| 10 | `update-budget` | Reallocate budget between channels or campaigns | Tool | ❌ Confirmation | *"Move $5000 from Facebook to TikTok"* |
| 11 | `get-alerts` | Proactive alerts — budget overspend, low ROAS, declining CTR, anomalies | Tool | ✅ Alert Cards | *"Any alerts I should know about?"* |
| 12 | `export-report` | Generate and download CSV/JSON report for a date range and filters | Tool | ❌ Download Link | *"Export monthly ROI report"* |

### MCP Server 2: Analytics Dashboard (Port 3002) — 8 Tools

| # | Tool | Description | MCP Type | UI View? | Example Query |
|:--|:-----|:------------|:---------|:---------|:--------------|
| 13 | `get-executive-summary` | C-suite overview — total spend, revenue, ROI, top/bottom performers, MoM trends | Resource + Tool | ✅ Executive View | *"Give me the executive summary for this month"* |
| 14 | `get-trend-analysis` | Multi-metric time series — CAC, ROAS, CPA, Spend, Revenue over selectable period | Tool | ✅ Trend Charts | *"Summarize ad performance trend"* |
| 15 | `get-client-report` | Performance report for a specific client across all their campaigns | Tool | ✅ Client Report | *"How is Acme Corp's marketing doing?"* |
| 16 | `get-channel-mix` | Channel allocation analysis — where is budget going, what's the optimal mix | Tool | ✅ Allocation Charts | *"What's our channel allocation breakdown?"* |
| 17 | `get-top-performers` | Ranked list of top campaigns, ad sets, or creatives by any metric | Tool | ✅ Leaderboard | *"Show me top 10 campaigns by ROAS"* |
| 18 | `get-underperformers` | Campaigns or ad sets below threshold — low ROAS, high CPA, declining CTR | Tool | ✅ Alert Table | *"Which campaigns need attention?"* |
| 19 | `get-daily-metrics` | Raw daily metrics for custom date range, with filters | Tool | ❌ JSON data | *"Get daily clicks for Google Ads, last 14 days"* |
| 20 | `get-industry-benchmarks` | Compare our metrics against industry averages | Tool | ✅ Benchmark Cards | *"How does our CPA compare to industry?"* |

### MCP Server 3: Team & Projects (Port 3003) — 10 Tools

| # | Tool | Description | MCP Type | UI View? | Example Query |
|:--|:-----|:------------|:---------|:---------|:--------------|
| 21 | `get-tasks` | Kanban board — all tasks with status, priority, assignee, due dates | Resource + Tool | ✅ Kanban Board | *"Show my tasks"* |
| 22 | `add-task` | Create a new task with title, description, priority, assignee, project | Tool | ❌ Confirmation | *"Create task: Review Q3 Facebook strategy"* |
| 23 | `update-task-status` | Move task between columns (todo → in_progress → review → done) | Tool | ❌ Confirmation | *"Mark the strategy review as done"* |
| 24 | `assign-task` | Assign or reassign a task to a team member | Tool | ❌ Confirmation | *"Assign the budget analysis to Sarah"* |
| 25 | `get-team-workload` | Team capacity chart — each member's task count, estimated hours, utilization % | Tool | ✅ Workload Chart | *"Show me team workload"* |
| 26 | `get-project-status` | Project overview — tasks by status, timeline, completion percentage | Tool | ✅ Project View | *"How is the Q3 Campaign Overhaul going?"* |
| 27 | `get-projects` | List all projects with status, task counts, team assignments | Tool | ✅ Project List | *"Show all active projects"* |
| 28 | `create-project` | Create a new marketing project with name, dates, description | Tool | ❌ Confirmation | *"Create project: Holiday Campaign 2025"* |
| 29 | `get-team-members` | List all team members with roles, teams, current task counts | Tool | ❌ JSON data | *"Who is on the Paid Social team?"* |
| 30 | `get-overdue-tasks` | Tasks past their due date, sorted by priority | Tool | ✅ Alert Table | *"Any overdue tasks?"* |

---

## 📂 Enhanced Project Structure

```
MCPApps/
├── package.json                     # Root scripts
├── .env                             # (minimal — just port config)
│
├── database/                        # ← NEW — Shared database layer
│   ├── package.json                 # Prisma + better-sqlite3
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma            # 15-table schema (above)
│   │   └── migrations/              # Auto-generated by Prisma
│   ├── seed.ts                      # 50K+ rows of realistic data
│   ├── client.ts                    # Shared Prisma client export
│   └── marketing.db                 # ← SQLite file (auto-created)
│
├── host/                            # ← ENHANCED — Chat host UI
│   ├── package.json
│   └── src/
│       ├── main.tsx
│       ├── components/
│       │   └── ChatApp.tsx          # Enhanced: better routing, loading states
│       └── services/
│           ├── mcpClient.ts         # Already fixed (Accept header, SSE parsing)
│           └── appBridgeManager.ts  # Unchanged
│
├── servers/
│   ├── campaign-manager/            # ← ENHANCED (was: marketing-dashboard)
│   │   ├── package.json
│   │   ├── main.ts                  # Express + Streamable HTTP
│   │   ├── server.ts                # 12 MCP tools registered
│   │   ├── db.ts                    # ← NEW — Prisma queries (replaces mock data.ts)
│   │   ├── tsconfig.json
│   │   ├── tsconfig.server.json
│   │   ├── vite.config.ts
│   │   ├── mcp-app.html
│   │   └── src/
│   │       └── mcp-app.tsx          # KPI Dashboard view (Chart.js)
│   │       # Future views: campaign-detail.tsx, channel-compare.tsx, budget-view.tsx
│   │
│   ├── analytics-dashboard/         # ← ENHANCED (was: weather-app)
│   │   ├── package.json
│   │   ├── main.ts
│   │   ├── server.ts                # 8 MCP tools registered
│   │   ├── db.ts                    # ← NEW — Analytics queries
│   │   ├── tsconfig.json
│   │   ├── tsconfig.server.json
│   │   ├── vite.config.ts
│   │   ├── mcp-app.html
│   │   └── src/
│   │       └── mcp-app.tsx          # Executive summary view
│   │       # Future views: trend-analysis.tsx, client-report.tsx
│   │
│   └── team-projects/               # ← ENHANCED (was: task-manager)
│       ├── package.json
│       ├── main.ts
│       ├── server.ts                # 10 MCP tools registered
│       ├── db.ts                    # ← NEW — Team/task queries
│       ├── tsconfig.json
│       ├── tsconfig.server.json
│       ├── vite.config.ts
│       ├── mcp-app.html
│       └── src/
│           └── mcp-app.tsx          # Kanban board view
│           # Future views: team-workload.tsx, project-timeline.tsx
│
└── Docs/
    ├── POC_Enhancement_Plan.md       # ← THIS FILE
    ├── Convert Dashboard to MCP App.md
    └── MCP_App_Conversion_Summary.md
```

---

## 🚀 Build Sequence (Step by Step)

### Phase 1: Database Foundation (Day 1)

> **Goal:** SQLite database with Prisma, 180 days of seed data, all queries working

```bash
# What gets built:
database/
├── prisma/schema.prisma    # 15 tables
├── seed.ts                 # Generates 50K+ rows
├── client.ts               # Shared Prisma export
└── marketing.db            # Auto-created file
```

**Steps:**
1. Create `database/` package with Prisma + SQLite
2. Define the full 15-table schema
3. Write seed script with realistic 180-day data
4. Run `npx prisma migrate dev` → creates `marketing.db`
5. Run `npx prisma db seed` → populates 50K+ rows
6. Verify with `npx prisma studio` (visual DB browser)

**Deliverable:** Run `npx prisma studio`, browse real campaign data in the browser

---

### Phase 2: Campaign Manager Server — Real Data (Day 2)

> **Goal:** Replace mock `data.ts` with real SQLite queries, add new tools

**What changes:**
- `data.ts` (hardcoded arrays) → `db.ts` (Prisma queries)
- Add 6 new tools: `compare-channels`, `get-campaign-list`, `get-campaign-detail`, `get-budget-status`, `get-alerts`, `export-report`
- Update existing `get-marketing-kpis` to query real data
- KPI dashboard view still works — same JSON shape, real numbers

```typescript
// db.ts — replaces data.ts
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export async function getMarketingKPIs(period: string) {
  const { startDate, endDate } = parsePeriod(period);

  const metrics = await prisma.dailyMetric.aggregate({
    where: { date: { gte: startDate, lte: endDate } },
    _sum: { spend: true, clicks: true, impressions: true, conversions: true, revenue: true },
    _avg: { cpa: true, roas: true, ctr: true },
  });

  // Calculate CAC, ROI, etc. from real data
  const totalSpend = metrics._sum.spend || 0;
  const totalConversions = metrics._sum.conversions || 0;
  const cac = totalConversions > 0 ? totalSpend / totalConversions : 0;

  // Get previous period for % change comparison
  const prevMetrics = await prisma.dailyMetric.aggregate({
    where: { date: { gte: prevStartDate, lte: prevEndDate } },
    _sum: { spend: true, conversions: true },
  });

  return { kpis: { cac, roi, totalSpend, ... }, channels: [...], trend: [...] };
}
```

**Deliverable:** Type *"Show me marketing KPIs"* → dashboard renders with **real database numbers**

---

### Phase 3: Analytics Dashboard Server — New Tools (Day 3)

> **Goal:** Replace weather app with a full analytics suite

**What gets built:**
- `get-executive-summary` — aggregated company-wide view
- `get-trend-analysis` — multi-metric time series from real data
- `get-client-report` — per-client performance
- `get-channel-mix` — allocation analysis
- `get-top-performers` / `get-underperformers` — ranked leaderboards
- `get-daily-metrics` — raw data access
- `get-industry-benchmarks` — comparison against stored benchmarks

**Deliverable:** Type *"Give me the executive summary"* → executive dashboard with real aggregations

---

### Phase 4: Team & Projects Server — Expand Tools (Day 4)

> **Goal:** Full project management with real team data from SQLite

**What gets built:**
- Upgrade existing Kanban to use Prisma (not in-memory arrays)
- `get-team-workload` — calculated from task assignments + estimated hours
- `get-project-status` — completion %, task breakdown, timeline
- `get-overdue-tasks` — queries `dueDate < NOW()` and `status != 'done'`
- `assign-task` — update task assignee in DB
- `create-project` — insert into SQLite

**Deliverable:** Type *"Who's overloaded on the team?"* → workload chart from real assignments

---

### Phase 5: Enhanced Chat Host UI (Day 5)

> **Goal:** Polish the chat interface for leadership demo

**Enhancements:**
- **Better intent routing** — expanded keyword/pattern matching for all 30 tools
- **Multi-turn context** — "Now show me just Google" after seeing all channels
- **Loading animations** — typing dots, skeleton screens
- **Error handling** — graceful messages when tools fail
- **Auto-connect** — connect to all 3 servers on startup (no manual "+" clicking)
- **Quick action buttons** — suggested queries below the input
- **Message formatting** — markdown rendering, data highlights
- **App switching** — tabs for multiple open views

**Deliverable:** Open app → professional chat → type anything → intelligent response

---

### Phase 6: Views Enhancement (Day 6-7)

> **Goal:** Build additional interactive views for the new tools

| View | Technology | What It Shows |
|:-----|:-----------|:-------------|
| Campaign Table | React table with sorting/filtering | All campaigns, click to drill down |
| Channel Comparison | Chart.js grouped bar chart | Side-by-side metrics for 2+ channels |
| Budget Status | KPI cards + progress bars | Pacing per channel with alerts |
| Executive Summary | Multi-section dashboard | Top-line metrics + sparklines + alerts |
| Trend Analysis | Chart.js multi-line chart | CAC, ROAS, CPA over time |
| Team Workload | Horizontal bar chart | Hours by team member + utilization % |
| Alert Cards | Styled cards with actions | Budget, performance, deadline alerts |

---

### Phase 7: Demo Polish (Day 8)

> **Goal:** Everything works flawlessly for the leadership presentation

- [ ] Verify all 30 tools respond correctly
- [ ] Test every example query from the demo script
- [ ] Check all UI views render without errors
- [ ] Ensure seed data tells a clear story (Facebook declining, TikTok rising)
- [ ] Add quick-start suggested queries in the chat
- [ ] Record a backup video demo
- [ ] Write talking points for each demo moment

---

temperature in Cary NC
temperature in India NC
temperature in New York

## 🎬 Demo Script (7 Minutes)

### Opening (30 sec)
> *"Today I want to show you something that changes how our teams interact with data. Instead of switching between Google Analytics, Meta Ads Manager, our project tools, and spreadsheets — what if every employee could just ask a question?"*

### Act 1: The Power of Questions (2 min)
1. Open `http://localhost:5173` — clean chat interface appears
2. Type: **"What was our CAC last week?"**
   - → KPI dashboard renders: CAC $38.20 ↓12%, with trend chart
   - → *"That's a real-time calculation across all channels from our database."*
3. Type: **"Show top-performing campaigns"**
   - → Sortable campaign table appears: 35 campaigns, ranked by ROAS
   - → *"No filters to set, no dashboard to navigate. Just ask."*

### Act 2: Deep Analysis (2 min)
4. Type: **"Compare Google vs Facebook last month"**
   - → Side-by-side comparison chart: Google ROAS 4.2x vs Facebook 2.8x
   - → *"Notice Facebook is declining. The system can catch this too..."*
5. Type: **"Any alerts I should know about?"**
   - → Alert cards: 🔴 Facebook ROAS below threshold, 🟡 LinkedIn over budget by 15%
   - → *"Proactive intelligence. It flags problems before you notice them."*

### Act 3: Taking Action (2 min)
6. Type: **"Create a task: Investigate Facebook ROAS decline"**
   - → Task created, Kanban board updates
   - → *"The AI doesn't just report — it helps you act."*
7. Type: **"Show me team workload"**
   - → Team capacity chart: Sarah at 95%, Mike at 40%
   - → *"Assign the task to Mike — he has bandwidth."*
8. Type: **"Export monthly ROI report"**
   - → CSV download triggers
   - → *"Enterprise workflow built in."*

### Close (30 sec)
> *"This is powered by MCP — an open standard that works with any AI. We can plug in HubSpot, Salesforce, Google Analytics, or any internal API. Each data source is a module. The platform grows with us. This is the future of how marketing teams work."*

---

## 🧩 Technology Stack

| Component | Technology | Why |
|:----------|:-----------|:----|
| Database | **SQLite** via Prisma | Zero setup, file-based, swap to PostgreSQL later |
| ORM | **Prisma** | Type-safe, auto-migrations, visual studio |
| MCP SDK | `@modelcontextprotocol/sdk` | Official MCP implementation |
| MCP Apps | `@modelcontextprotocol/ext-apps` | Interactive UI views in iframes |
| Chat Host | **React 18 + Vite + TypeScript** | Fast, modern, type-safe |
| Charts | **Chart.js + react-chartjs-2** | Line, bar, doughnut, radar |
| View Bundling | **Vite + vite-plugin-singlefile** | Single HTML file per view |
| Transport | **StreamableHTTPServerTransport** | Stateless JSON-RPC over HTTP |
| Runtime | **Node.js 18+** | LTS, stable |

---

## 🔧 Quick Start (After Enhancement)

```bash
# 1. Install everything
npm run install:all

# 2. Set up database (creates marketing.db + seeds 50K rows)
cd database && npx prisma migrate dev && npx prisma db seed

# 3. (Optional) Browse the data visually
npx prisma studio
# → Opens http://localhost:5555 with a visual DB browser

# 4. Build all server views
npm run build:servers

# 5. Start everything
npm run dev
# → Chat Host: http://localhost:5173
# → Campaign Manager: http://localhost:3001/mcp
# → Analytics Dashboard: http://localhost:3002/mcp
# → Team & Projects: http://localhost:3003/mcp

# 6. Open browser, start asking questions!
```

---

## 💰 What This Proves to Leadership

| # | Point | Evidence |
|:--|:------|:---------|
| 1 | **Natural Language Access** | Any employee asks questions in plain English — no dashboard training |
| 2 | **Real Data** | 180 days of realistic metrics from SQLite — not hardcoded mock numbers |
| 3 | **Interactive, Not Static** | Charts, drill-downs, comparisons, Kanban boards — all inside the chat |
| 4 | **Actionable** | Create tasks, update budgets, export reports — not just read-only |
| 5 | **Proactive Alerts** | System flags budget overspend, declining ROAS, overdue tasks automatically |
| 6 | **Open Standard (MCP)** | Works with Claude, ChatGPT, any AI — not vendor-locked |
| 7 | **Pluggable Architecture** | New data source = new MCP server. No host changes needed |
| 8 | **Production Path Clear** | SQLite → PostgreSQL, add auth, plug real APIs — architecture ready |
| 9 | **Replaces 10+ Tools** | Google Analytics + Meta Ads Manager + Spreadsheets + Project tools = one chat |
| 10 | **Every Role Served** | Media Buyer, Account Manager, VP, C-Suite — same interface, different questions |

---

## 📊 Success Metrics for POC

| Metric | Target |
|:-------|:-------|
| Tools implemented | 30 |
| Interactive UI views | 9 |
| Database tables | 15 |
| Seed data rows | 50,000+ |
| Supported user queries | 50+ distinct questions |
| Time to answer any question | < 2 seconds |
| Setup time (fresh clone) | < 3 minutes |
| External dependencies | Zero (no Docker, no cloud, no API keys) |

---

## 🔮 Production Roadmap (Post-POC)

| Phase | What | Timeframe |
|:------|:-----|:----------|
| **Auth** | Add login, JWT, role-based access | Week 1 |
| **PostgreSQL** | Swap SQLite → PostgreSQL (change one line in Prisma) | Week 1 |
| **LLM Routing** | Replace keyword matching with OpenAI/Claude intent classification | Week 2 |
| **Real APIs** | Connect Google Ads, Meta Marketing API, HubSpot | Week 3-4 |
| **Real-time** | WebSocket for live metric updates | Week 4 |
| **Mobile** | Responsive design + PWA | Week 5 |
| **Multi-tenant** | Per-client data isolation | Week 6 |
| **Deployment** | Docker + Kubernetes on AWS/GCP | Week 6-8 |

---

**Ready to build. Start with Phase 1 (database + Prisma + seed data)?**
