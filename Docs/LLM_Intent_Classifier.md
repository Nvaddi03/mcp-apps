# LLM Intent Classifier

## Overview

The LLM Intent Classifier replaces the rule-based intent router with **OpenAI GPT-4o-mini**, enabling natural language understanding for all user queries. It classifies user messages into tool calls across three MCP servers.

## Architecture

```
User Message → LLM Classifier → { tool, args, summary }
                    ↓
              OpenAI GPT-4o-mini
              (temperature: 0.1)
                    ↓
         ┌─────────┼─────────┐
         ▼         ▼         ▼
   Marketing    Weather    Task
   Dashboard     App      Manager
```

## Configuration

| Setting | Source | Default |
|---------|--------|---------|
| API Key | `VITE_OPENAI_API_KEY` in `host/.env` | — |
| Model | `VITE_OPENAI_MODEL` in `host/.env` | `gpt-4o-mini` |
| Temperature | Hardcoded | `0.1` |
| Max Tokens | Hardcoded | `300` |
| Context Window | Last 6 messages | — |

## How It Works

1. **`isLLMEnabled()`** — Checks if API key is present (> 10 chars)
2. **`classifyIntent(userMessage, conversationHistory, connectedAppIds)`** — Sends user message + last 6 conversation messages + list of connected apps to OpenAI
3. **`getServerIdForTool(toolName)`** — Maps returned tool name to the correct MCP server ID

### Flow in ChatApp

```
User types message
  → isLLMEnabled()?
    → YES: classifyIntent() → get tool + args + summary
           → getServerIdForTool() → find server
           → callServerTool() → execute
           → display result
    → NO:  Fall back to rule-based routing (15 rules)
```

## Response Format

The LLM returns valid JSON:

```json
{
  "tool": "get-marketing-kpis",
  "args": { "period": "last_month" },
  "summary": "Pulling up your marketing KPIs for last month..."
}
```

For greetings/help:

```json
{
  "tool": "none",
  "args": {},
  "summary": "👋 Hi! I'm your Marketing Intelligence assistant..."
}
```

## Available Tools (28 Total)

### Campaign Manager — `marketing-dashboard` (12 tools)

| Tool | Description | Key Args |
|------|-------------|----------|
| `get-marketing-kpis` | KPI dashboard (CAC, ROI, ROAS, Spend) | `period` |
| `get-channel-performance` | Deep dive into one channel | `channel`, `period` |
| `compare-channels` | Compare 2+ channels | `channels[]`, `period` |
| `get-campaign-list` | List/search campaigns | `sortBy`, `limit`, `channel` |
| `get-budget-status` | Budget pacing | `month` |
| `get-alerts` | Alerts and warnings | — |
| `export-report` | Export/download data as CSV | `period`, `channel` |
| `get-ad-performance` | Ad set performance | `channel` |
| `create-campaign` | Create a new campaign | `name`, `channel`, `totalBudget` |
| `update-campaign` | Update/pause campaign | `campaignId`, `status` |
| `update-budget` | Change channel budget | `channel`, `newBudget` |

### Weather App — `weather-app` (2 tools)

| Tool | Description | Key Args |
|------|-------------|----------|
| `get-weather` | Full weather for a city | `city` |
| `get-hourly-detail` | Hourly breakdown | `city` |

### Task Manager — `task-manager` (10 tools)

| Tool | Description | Key Args |
|------|-------------|----------|
| `get-tasks` | Kanban board / all tasks | — |
| `add-task` | Create a task | `title`, `priority` |
| `update-task-status` | Move a task | `taskId`, `status` |
| `get-overdue-tasks` | Overdue/late tasks | — |
| `get-team-workload` | Team workload/capacity | — |
| `get-team-members` | List team members | — |
| `get-projects` | List projects | — |
| `get-project-status` | Project detail | `projectId` |
| `get-executive-summary` | C-suite overview | — |
| `get-trend-analysis` | Trends over time | `period` |

## System Prompt Design

The system prompt follows these critical rules:

1. **Always pick a tool** — never ask clarifying questions
2. **Default to `get-marketing-kpis`** for vague/unclear queries
3. **Summaries are action statements** — never questions back to the user
4. **Greetings return `tool: "none"`** with a friendly capabilities list

## Error Handling

| Scenario | Behavior |
|----------|----------|
| No API key | Returns `{ tool: "fallback" }` → rule-based routing |
| API error (non-200) | Returns `{ tool: "fallback" }` → rule-based routing |
| JSON parse failure | Returns `{ tool: "fallback" }` → rule-based routing |
| Tool found but server not connected | Shows "connect the app" message to user |
| Markdown-wrapped JSON | Auto-stripped before parsing |

## File Location

```
host/src/services/llmClassifier.ts
```

## Dependencies

- OpenAI API (GPT-4o-mini) — called via `fetch` from browser
- No SDK required — direct REST API call

## Test Queries

### 🟢 Greetings & Help

| # | Query | Expected Tool | Expected Behavior |
|---|-------|---------------|-------------------|
| 1 | "Hi" | `none` | Friendly greeting with capabilities list |
| 2 | "Hello" | `none` | Friendly greeting |
| 3 | "Hey there" | `none` | Friendly greeting |
| 4 | "What can you do?" | `none` | List capabilities |
| 5 | "Help" | `none` | List capabilities |
| 5a | "What can you do?" (after connecting 2 apps) | `none` | Should still show greeting, not "I wasn't sure" |

### 📊 Marketing KPIs (General)

| # | Query | Expected Tool | Expected Args |
|---|-------|---------------|---------------|
| 6 | "Show me the dashboard" | `get-marketing-kpis` | `{}` |
| 7 | "How are we doing?" | `get-marketing-kpis` | `{}` |
| 8 | "Marketing performance" | `get-marketing-kpis` | `{}` |
| 9 | "Show me the numbers" | `get-marketing-kpis` | `{}` |
| 10 | "What's our ROI?" | `get-marketing-kpis` | `{}` |
| 11 | "KPIs for last month" | `get-marketing-kpis` | `{ period: "last_month" }` |
| 12 | "How did we do last quarter?" | `get-marketing-kpis` | `{ period: "last_quarter" }` |
| 13 | "Give me an overview" | `get-marketing-kpis` | `{}` |

### 📈 Channel Performance

| # | Query | Expected Tool | Expected Args |
|---|-------|---------------|---------------|
| 14 | "How is Facebook doing?" | `get-channel-performance` | `{ channel: "facebook" }` |
| 15 | "Google ads performance" | `get-channel-performance` | `{ channel: "google" }` |
| 16 | "LinkedIn stats" | `get-channel-performance` | `{ channel: "linkedin" }` |
| 17 | "TikTok performance last week" | `get-channel-performance` | `{ channel: "tiktok", period: "last_week" }` |
| 18 | "How's Instagram doing this month?" | `get-channel-performance` | `{ channel: "instagram", period: "last_month" }` |

### 🔄 Channel Comparison

| # | Query | Expected Tool | Expected Args |
|---|-------|---------------|---------------|
| 19 | "Compare Google and Facebook" | `compare-channels` | `{ channels: ["google", "facebook"] }` |
| 20 | "Google vs TikTok vs LinkedIn" | `compare-channels` | `{ channels: ["google", "tiktok", "linkedin"] }` |
| 21 | "Which channel is best?" | `compare-channels` | `{ channels: [...] }` |

### 📋 Campaigns

| # | Query | Expected Tool | Expected Args |
|---|-------|---------------|---------------|
| 22 | "Show me campaigns" | `get-campaign-list` | `{}` |
| 23 | "Top performing campaigns" | `get-campaign-list` | `{ sortBy: "roas" }` |
| 24 | "List Facebook campaigns" | `get-campaign-list` | `{ channel: "facebook" }` |
| 25 | "Create a campaign called Summer Sale on Google" | `create-campaign` | `{ name: "Summer Sale", channel: "google" }` |
| 26 | "Pause campaign 5" | `update-campaign` | `{ campaignId: "5", status: "paused" }` |

### 💰 Budget & Alerts

| # | Query | Expected Tool | Expected Args |
|---|-------|---------------|---------------|
| 27 | "Budget status" | `get-budget-status` | `{}` |
| 28 | "Are we over budget?" | `get-budget-status` | `{}` |
| 29 | "How's our spending?" | `get-budget-status` | `{}` |
| 30 | "Any alerts?" | `get-alerts` | `{}` |
| 31 | "What needs attention?" | `get-alerts` | `{}` |
| 32 | "Any problems?" | `get-alerts` | `{}` |
| 33 | "Set Google budget to 50000" | `update-budget` | `{ channel: "google", newBudget: 50000 }` |

### 📥 Reports

| # | Query | Expected Tool | Expected Args |
|---|-------|---------------|---------------|
| 34 | "Export monthly report" | `export-report` | `{ period: "last_month" }` |
| 35 | "Download Facebook data" | `export-report` | `{ channel: "facebook" }` |

### 🌤️ Weather

| # | Query | Expected Tool | Expected Args |
|---|-------|---------------|---------------|
| 36 | "Weather in New York" | `get-weather` | `{ city: "New York" }` |
| 37 | "What's the temperature in London?" | `get-weather` | `{ city: "London" }` |
| 38 | "Is it raining in Tokyo?" | `get-weather` | `{ city: "Tokyo" }` |
| 39 | "Hourly forecast for Chicago" | `get-hourly-detail` | `{ city: "Chicago" }` |
| 40 | "Weather in Cary NC" | `get-weather` | `{ city: "Cary NC" }` |

### ✅ Tasks

| # | Query | Expected Tool | Expected Args |
|---|-------|---------------|---------------|
| 41 | "Show my tasks" | `get-tasks` | `{}` |
| 42 | "What's on my to-do?" | `get-tasks` | `{}` |
| 43 | "Add a task: Review Q3 report" | `add-task` | `{ title: "Review Q3 report" }` |
| 44 | "Create a high priority task: Fix landing page" | `add-task` | `{ title: "Fix landing page", priority: "high" }` |
| 45 | "Any overdue tasks?" | `get-overdue-tasks` | `{}` |
| 46 | "Team workload" | `get-team-workload` | `{}` |
| 47 | "Show projects" | `get-projects` | `{}` |
| 48 | "Executive summary" | `get-executive-summary` | `{}` |

### 🧪 Edge Cases & Vague Queries

| # | Query | Expected Tool | Expected Behavior |
|---|-------|---------------|-------------------|
| 49 | "asdfghjkl" | `get-marketing-kpis` | Default to dashboard for gibberish |
| 50 | "Show me everything" | `get-marketing-kpis` | Default to dashboard |
| 51 | "What's happening?" | `get-marketing-kpis` | Default to dashboard |
| 52 | "Thanks!" | `none` | Friendly response |
| 53 | "Weather" | `get-weather` | Should ask/default city or pick a default |
| 54 | "Compare" | `compare-channels` | Should compare all channels |
