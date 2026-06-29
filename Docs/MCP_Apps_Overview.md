# 🚀 MCP Apps — Marketing Intelligence Platform

> **One chat interface to replace 10+ dashboards.** Ask questions in plain English, get interactive dashboards, take actions — all powered by the open MCP standard.

---

## 💡 What Is This?

A **conversational AI platform** where any employee types a natural language question and instantly gets:
- 📊 Interactive dashboards with real data
- 📈 Charts, KPIs, trend analysis
- ✅ Actions — create tasks, export reports, update budgets
- 🌦️ Live weather data from any city worldwide

No login. No filters. No training. Just ask.

---

## 🏗️ How It Works

```
User types question → Intent Router → MCP Server → Data Source → Interactive UI Response
```

| Layer | What It Does |
|:------|:-------------|
| **Chat Host** (React) | ChatGPT-style interface at `localhost:5173` |
| **Intent Router** | Matches keywords to the right tool (15 rules, handles misspellings) |
| **MCP Servers** | 3 backend services exposing tools via JSON-RPC over HTTP |
| **Views** | Rich React dashboards rendered inside chat as iframes |

---

## 📱 The 3 MCP Servers

### 1️⃣ Campaign Manager — `:3001`
> Marketing intelligence powered by **SQLite database** (13 tables, 3,774 rows of real seed data)

| Tool | What It Does | Example Query |
|:-----|:-------------|:--------------|
| `get-marketing-kpis` | KPI dashboard — CAC, ROI, ROAS, Spend | *"What was our CAC last week?"* |
| `get-channel-performance` | Channel deep dive with daily breakdown | *"How is Facebook performing?"* |
| `compare-channels` | Side-by-side channel comparison | *"Compare Google vs Facebook"* |
| `get-campaign-list` | All campaigns, sortable | *"Show top campaigns"* |
| `get-budget-status` | Budget pacing & alerts | *"Which campaigns are over budget?"* |
| `get-alerts` | Proactive alerts (budget, ROAS, CTR) | *"Any alerts?"* |
| `export-report` | CSV download | *"Export monthly ROI report"* |
| + 5 more | Create/update campaigns, budgets, ad performance | |

**View:** 4 KPI cards + trend chart + interactive channel table with drill-down

---

### 2️⃣ Weather App — `:3002`
> **Live weather** from Open-Meteo API (free, no API key) — works for any city worldwide

| Tool | What It Does | Example Query |
|:-----|:-------------|:--------------|
| `get-weather` | Current + hourly + 7-day forecast with interactive view | *"Weather in Cary NC"* |
| `get-hourly-detail` | Detailed hourly breakdown | *"Hourly forecast for NYC"* |

**View:** Apple Weather-inspired design — dynamic gradients, sparkline chart, 7-day forecast with color-coded temp bars, wind compass, UV scale, Leaflet map

---

### 3️⃣ Task Manager — `:3003`
> Project & task management with Kanban board

| Tool | What It Does | Example Query |
|:-----|:-------------|:--------------|
| `get-tasks` | Kanban board view | *"Show my tasks"* |
| `add-task` | Create new task | *"Create task: Review Q3 strategy"* |
| `update-task-status` | Move task status | *"Mark strategy review as done"* |

**View:** Kanban board with columns (Todo → In Progress → Review → Done)

---

## 🔌 Tech Stack

| Component | Technology |
|:----------|:-----------|
| Frontend | React 18 + Vite + TypeScript |
| MCP SDK | `@modelcontextprotocol/sdk` + `ext-apps` |
| Database | SQLite via better-sqlite3 |
| Charts | Chart.js + react-chartjs-2 |
| Maps | Leaflet |
| Weather API | Open-Meteo (free, no key) |
| View Bundling | Vite + vite-plugin-singlefile |
| Transport | StreamableHTTP (stateless JSON-RPC) |

---

## ⚡ Quick Start

```bash
# 1. Install
npm run install:all

# 2. Seed database
cd database && npx tsx seed.ts

# 3. Build views
cd servers/marketing-dashboard && INPUT=mcp-app.html npx vite build
cd servers/weather-app && INPUT=mcp-app.html npx vite build
cd servers/task-manager && INPUT=mcp-app.html npx vite build

# 4. Start servers
node servers/marketing-dashboard/dist-server/main.js   # :3001
node servers/weather-app/dist-server/main.js            # :3002
node servers/task-manager/dist-server/main.js           # :3003

# 5. Start host
cd host && npx vite dev                                 # :5173

# 6. Open http://localhost:5173 and start asking questions!
```

---

## 🎬 Demo Queries to Try

```
"What was our CAC last week?"          → KPI Dashboard
"How is Facebook performing?"          → Channel Detail
"Compare Google vs Facebook"           → Side-by-side Charts
"Which campaigns are over budget?"     → Budget Alerts
"Any alerts I should know about?"      → Alert Cards
"Export monthly ROI report"            → CSV Download
"Weather in New York"                  → Live Weather Dashboard
"Temperature in Cary NC"              → Weather with Map
"Show my tasks"                        → Kanban Board
"Create task: Review Q3 strategy"      → Task Created
```

---

## 🔑 Key Differentiators

| # | What | Why It Matters |
|:--|:-----|:---------------|
| 1 | **Natural Language** | No dashboard training needed |
| 2 | **Real Data** | SQLite with 3,774 rows — not hardcoded mocks |
| 3 | **Interactive Views** | Charts, drill-downs, maps — not just text |
| 4 | **Actionable** | Create tasks, export reports, update data |
| 5 | **Live APIs** | Weather pulls real-time data from Open-Meteo |
| 6 | **Open Standard (MCP)** | Works with Claude, ChatGPT, any AI |
| 7 | **Pluggable** | New data source = new MCP server, no host changes |
| 8 | **Zero Infrastructure** | No Docker, no cloud, no API keys — just `npm run dev` |

---

## 🔮 Production Path

SQLite → **PostgreSQL** · Add **Auth/JWT** · Replace keyword routing with **LLM** · Connect **real APIs** (Google Ads, Meta, HubSpot) · **WebSocket** for real-time · **Docker + K8s** deployment

---

*Built with MCP (Model Context Protocol) — the open standard for AI-data integration.*
