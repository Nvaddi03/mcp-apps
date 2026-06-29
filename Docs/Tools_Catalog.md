# MCP Tools Catalog

> Last updated: April 21, 2026
>
> Companion to [`Architecture_Diagram.md`](./Architecture_Diagram.md) —
> shows **what each MCP server exposes** (tools + UI resources).

## Visual Overview

```mermaid
flowchart LR

H([Host Chat])

subgraph M["📊 Marketing Dashboard :3001"]
  direction TB
  M1[get-marketing-kpis 🎨]
  M2[get-channel-performance 🎨]
  M3[compare-channels 🎨]
  M4[get-campaign-list 🎨]
  M5[get-campaign-detail]
  M6[get-ad-performance]
  M7[get-budget-status 🎨]
  M8[get-alerts]
  M9[get-clients 🎨]
  M10[create-campaign]
  M11[update-campaign]
  M12[update-budget]
  M13[export-report]
end

subgraph W["🌤️ Weather App :3002"]
  direction TB
  W1[get-weather 🎨]
  W2[get-hourly-detail]
end

subgraph T["📋 Task Manager :3003"]
  direction TB
  T1[get-tasks 🎨]
  T2[add-task]
  T3[update-task-status]
  T4[get-overdue-tasks]
  T5[get-team-workload 🎨]
  T6[get-team-members]
  T7[get-projects 🎨]
  T8[get-project-status]
  T9[get-executive-summary 🎨]
  T10[get-trend-analysis 🎨]
end

H --> M
H --> W
H --> T

classDef host fill:#fef3c7,stroke:#d97706,stroke-width:2px,color:#000
classDef mkt fill:#fed7aa,stroke:#ea580c,stroke-width:2px,color:#000
classDef wx fill:#dbeafe,stroke:#2563eb,stroke-width:2px,color:#000
classDef tsk fill:#d1fae5,stroke:#059669,stroke-width:2px,color:#000

class H host
class M1,M2,M3,M4,M5,M6,M7,M8,M9,M10,M11,M12,M13 mkt
class W1,W2 wx
class T1,T2,T3,T4,T5,T6,T7,T8,T9,T10 tsk
```

> 🎨 = tool has an **MCP App UI** (renders in the chat inline, not just text)

---

## 📊 Marketing Dashboard — 13 tools

| # | Tool | UI? | What it does | Sample query |
|---|---|---|---|---|
| 1 | `get-marketing-kpis` | 🎨 | Full dashboard: CAC, ROAS, spend, clicks, charts | "show me KPIs" |
| 2 | `get-channel-performance` | 🎨 | Deep dive into one channel | "how is Facebook doing?" |
| 3 | `compare-channels` | 🎨 | Side-by-side compare 2+ channels | "compare Google vs TikTok" |
| 4 | `get-campaign-list` | 🎨 | List/search campaigns | "top performing campaigns" |
| 5 | `get-campaign-detail` | — | Drill into one campaign | "details for Summer Sale campaign" |
| 6 | `get-ad-performance` | — | Ad-set level metrics | "ad performance on Google" |
| 7 | `get-budget-status` | 🎨 | Budget pacing + utilization | "budget status" |
| 8 | `get-alerts` | — | Active warnings | "any alerts?" |
| 9 | `get-clients` | 🎨 | Client roster with ROI | "show our clients" |
| 10 | `create-campaign` | — | Create a new campaign | "create a Facebook campaign" |
| 11 | `update-campaign` | — | Pause / update a campaign | "pause X campaign" |
| 12 | `update-budget` | — | Change channel budget | "increase Google budget to 50k" |
| 13 | `export-report` | — | Generate CSV report | "export last month report" |

---

## 🌤️ Weather App — 2 tools

| # | Tool | UI? | What it does | Sample query |
|---|---|---|---|---|
| 1 | `get-weather` | 🎨 | Current + 7-day forecast, map, charts, °F/°C toggle | "weather in Cary in degrees" |
| 2 | `get-hourly-detail` | — | 24-hour text breakdown | "hourly forecast for Chicago" |

---

## 📋 Task Manager — 10 tools

| # | Tool | UI? | What it does | Sample query |
|---|---|---|---|---|
| 1 | `get-tasks` | 🎨 | Kanban board view | "show my tasks" |
| 2 | `add-task` | — | Create a task | "add task: review PR" |
| 3 | `update-task-status` | — | Move task to new column | "mark task X as done" |
| 4 | `get-overdue-tasks` | — | Late/overdue list | "what's overdue?" |
| 5 | `get-team-workload` | 🎨 | Team capacity chart | "team workload" |
| 6 | `get-team-members` | — | List of team members | "show team" |
| 7 | `get-projects` | 🎨 | Project portfolio | "our projects" |
| 8 | `get-project-status` | — | Detailed status for one project | "project X status" |
| 9 | `get-executive-summary` | 🎨 | Exec/C-suite overview | "executive summary" |
| 10 | `get-trend-analysis` | 🎨 | Trends over time | "performance trends" |

---

## 📈 Stats

| Server | Tools | UI tools | Plain tools |
|---|---:|---:|---:|
| Marketing Dashboard | 13 | 6 | 7 |
| Weather App | 2 | 1 | 1 |
| Task Manager | 10 | 5 | 5 |
| **Total** | **25** | **12** | **13** |

---

## How to add a new tool (1-min cheat sheet)

**Plain text tool** (no UI):
```ts
server.tool("my-tool", { arg: z.string() }, async ({ arg }) => ({
  content: [{ type: "text", text: `Result: ${arg}` }],
}));
```

**Tool with UI** (MCP App Framework):
```ts
registerAppTool(server, "my-tool", {
  title: "My Tool",
  description: "...",
  inputSchema: { arg: z.string() },
  _meta: { ui: { resourceUri: "ui://my-tool/mcp-app.html" } },
}, async ({ arg }) => ({
  content: [{ type: "text", text: JSON.stringify(data) }],
}));

registerAppResource(server, "ui://my-tool/mcp-app.html",
  "ui://my-tool/mcp-app.html",
  { mimeType: RESOURCE_MIME_TYPE },
  async () => ({ text: readFileSync("dist/mcp-app.html", "utf-8") })
);
```

Then update the LLM classifier prompt (`host/src/services/llmClassifier.ts`) so the LLM knows when to pick it.
