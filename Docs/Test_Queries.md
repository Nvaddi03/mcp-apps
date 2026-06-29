# Top Test Queries — MCP Chat Platform

> 20 queries per category to exercise tool routing, argument extraction, UI rendering, and cross-app behavior. Copy-paste into the chat to validate end-to-end.

---

## 📊 Marketing Dashboard — 20 Queries

Server: `localhost:3001` • Tools: `get-marketing-kpis`, `get-channel-performance`, `compare-channels`, `get-campaign-list`, `get-campaign-detail`, `get-ad-performance`, `create-campaign`, `update-campaign`, `get-budget-status`, `update-budget`, `get-alerts`, `export-report`, `get-clients`

without connectin to any app -
Hi  
what you do
show list if companies

Connet to marking 
need a list of marketing companies
show only top 2 companies.
looking for some KPI report
need to KPI in PI chart
PI chart is intractive 

im looking for Cary weather
Show me list of comapnies
Any alerts I should know about?

KPI reports
looking for only Instagram 
what type of chart you support

weather in Washington DC
show kpi in radar style

show KPI in radar style
for last week

Show me marketing KPIs for last month
im looking for only ticktok ads
What are our KPIs this quarter?
Show me marketing KPIs as a pie chart?
Show me list of comapnies
Any alerts I should know about?
List all active Facebook campaigns
Show me our clients and their spend
Compare Google vs Facebook
Compare all channels for last week
list of chart support by you
show kpi in radar style
Export last month's Facebook report
Weather in Cary, 
show marketing KPIs


| # | Query | Expected Tool | Key Args | What to verify |
|---|---|---|---|---|
| 1 | *"Show me marketing KPIs for last month"* | `get-marketing-kpis` | `period: last_month` | Dashboard UI with CAC/ROAS/Spend tiles |
| 2 | *"What are our KPIs this quarter?"* | `get-marketing-kpis` | `period: last_quarter` | Period label reflects "last_quarter" |
| 3 | *"Show marketing performance today"* | `get-marketing-kpis` | `period: today` | Today's data, small numbers |
| 4 | *"Show me marketing KPIs as a pie chart"* | `get-marketing-kpis` | `chartType: pie` | Pie chart preselected in dashboard |
| 5 | *"Display last month's KPIs in a bar chart"* | `get-marketing-kpis` | `period: last_month, chartType: bar` | Bar chart toggle active |
| 6 | *"Show a radar chart of marketing metrics"* | `get-marketing-kpis` | `chartType: radar` | Radar visualization active |
| 7 | *"How is Facebook performing?"* | `get-channel-performance` | `channel: facebook` | Single-channel deep dive |
| 8 | *"Show Google Ads details for this quarter"* | `get-channel-performance` | `channel: google, period: last_quarter` | Google-only metrics |
| 9 | *"Compare Google vs Facebook"* | `compare-channels` | `channels: [google, facebook]` | Side-by-side comparison |
| 10 | *"Compare all channels for last week"* | `compare-channels` | `channels: [...], period: last_week` | 4+ channel comparison |
| 11 | *"Show top campaigns by ROAS"* | `get-campaign-list` | `sortBy: roas` | Campaign table, sorted |
| 12 | *"List all active Facebook campaigns"* | `get-campaign-list` | `channel: facebook, status: active` | Filtered list |
| 13 | *"Show campaigns for Acme Corp"* | `get-campaign-list` | `client: Acme Corp` | Client-filtered |
| 14 No | *"Create a Google Search campaign for TechStart with $50,000 budget and $1,500 daily"* | `create-campaign` | `channel, client, totalBudget, dailyBudget` | Confirmation + new campaign ID |
| 15 | *"Pause the LinkedIn Lead Gen campaign"* | `update-campaign` | `campaignId, status: paused` | Status change confirmation |
| 16 | *"Which campaigns are over budget?"* | `get-budget-status` | `—` | Budget-pacing alerts |
| 17 | *"Move $5000 from Facebook to TikTok budget"* | `update-budget` | `channel, newBudget` | Budget update result |
| 18 | *"Any alerts I should know about?"* | `get-alerts` | `—` | Critical/warning/info counts |
| 19 | *"Export last month's Facebook report"* | `export-report` | `channel: facebook, period: last_month` | Daily metrics export |
| 20 | *"Show me our clients and their spend"* | `get-clients` | `—` | Client table with ROI |

---

## 🌤️ Weather App — 20 Queries

Server: `localhost:3002` • Tools: `get-weather` (+ supporting tools)

| # | Query | Expected Tool | Key Args | What to verify |
|---|---|---|---|---|
| 1 | *"What's the weather in Cary?"* | `get-weather` | `city: Cary` | Forecast UI + map |
| 2 | *"Show me the weather in London"* | `get-weather` | `city: London` | Map centers on London |
| 3 | *"How's the weather in Tokyo?"* | `get-weather` | `city: Tokyo` | JP timezone forecast |
| 4 | *"Weather in New York in Celsius"* | `get-weather` | `city: New York, unit: C` | °C preset in UI toggle |
| 5 | *"Show Cary temperature in Fahrenheit"* | `get-weather` | `city: Cary, unit: F` | °F preset in UI toggle |
| 6 | *"What's the temperature in degrees for Paris?"* | `get-weather` | `city: Paris, unit: C` | "degrees" → Celsius default |
| 7 | *"Weather in Mumbai in celsius"* | `get-weather` | `city: Mumbai, unit: C` | °C rendered |
| 8 | *"Show me weather for San Francisco"* | `get-weather` | `city: San Francisco` | Multi-word city parsed |
| 9 | *"Weather forecast for Sydney"* | `get-weather` | `city: Sydney` | 7-day forecast cards |
| 10 | *"How cold is it in Moscow?"* | `get-weather` | `city: Moscow` | Sub-zero temps render |
| 11 | *"Weather in Dubai in fahrenheit"* | `get-weather` | `city: Dubai, unit: F` | High-temp in °F |
| 12 | *"What's the forecast for Berlin?"* | `get-weather` | `city: Berlin` | Forecast tab active |
| 13 | *"Show weather in Bangalore"* | `get-weather` | `city: Bangalore` | Indian city resolved |
| 14 | *"How's it looking in Seattle today?"* | `get-weather` | `city: Seattle` | Today's conditions |
| 15 | *"Temperature in Toronto"* | `get-weather` | `city: Toronto` | °C default (Canada) |
| 16 | *"Weather in Rio de Janeiro"* | `get-weather` | `city: Rio de Janeiro` | Accented/multi-word |
| 17 | *"Is it raining in Seattle?"* | `get-weather` | `city: Seattle` | Precipitation visible |
| 18 | *"What's the humidity in Singapore?"* | `get-weather` | `city: Singapore` | Humidity metric shown |
| 19 | *"Show me weather in Cape Town in Celsius"* | `get-weather` | `city: Cape Town, unit: C` | Southern hemisphere season |
| 20 | *"Weather forecast Amsterdam fahrenheit"* | `get-weather` | `city: Amsterdam, unit: F` | Word order tolerance |

---

## 🔀 Mixed / Cross-App — 20 Queries

These validate **LLM routing across multiple servers** and **context-switching in one conversation**.

| # | Query | Expected Behavior | What to verify |
|---|---|---|---|
| 1 | *"Weather in Cary, then show marketing KPIs"* | Two tool calls in sequence | Both UIs render; no interference |
| 2 | *"Show marketing KPIs for last month, then tasks"* | Marketing UI → Task Kanban | Bridge switches cleanly |
| 3 | *"What's the weather? And any marketing alerts?"* | `get-weather` + `get-alerts` | Two separate results |
| 4 | *"Compare Google vs Facebook. Also, what's Tokyo's weather?"* | `compare-channels` + `get-weather` | Different servers hit |
| 5 | *"Show Facebook performance"* → follow-up: *"Now compare with Google"* | `get-channel-performance` → `compare-channels` | Context carried forward |
| 6 | *"Weather in NYC in Celsius"* → follow-up: *"Now in Fahrenheit"* | `get-weather` twice with different `unit` | Unit arg flips |
| 7 | *"Show me marketing KPIs"* → *"As a pie chart"* | Same tool, new `chartType` | Chart refresh |
| 8 | *"List my tasks"* → *"Weather in London"* → *"Back to KPIs"* | Tasks → Weather → Marketing | 3-way context switch |
| 9 | *"Add a task to review Google Ads"* | `task-manager` create-task | Kanban updates |
| 10 | *"Show tasks and budget alerts"* | `task-manager` + `get-alerts` | Two UIs rendered |
| 11 | *"Create a Facebook campaign for $10k and add a task to monitor it"* | `create-campaign` + `create-task` | Both succeed |
| 12 | *"Weather in Paris then Sydney"* | `get-weather` twice | Second overrides first cleanly |
| 13 | *"What's happening today? Weather + marketing"* | `get-weather` + `get-marketing-kpis` (period:today) | Two apps in one response flow |
| 14 | *"Show campaigns for Acme Corp, and weather in their HQ city"* | `get-campaign-list` + `get-weather` | LLM infers implicit city |
| 15 | *"Export last month's report and remind me tomorrow"* | `export-report` + `create-task` | Cross-app workflow |
| 16 | *"What's our ROAS this quarter?"* → *"How does it compare to last quarter?"* | `get-marketing-kpis` → same tool with different `period` | Context for follow-up |
| 17 | *"Any alerts? And weather in Seattle in F?"* | `get-alerts` + `get-weather(unit: F)` | Unit extraction still works |
| 18 | *"Show Google, Facebook, and LinkedIn comparison as a bar chart"* | `compare-channels` | 3-channel array parsed |
| 19 | *"Move $10k from Google to TikTok, then show the updated budget status"* | `update-budget` → `get-budget-status` | Sequential server actions |
| 20 | *"Show all my tasks, marketing KPIs for today, and weather in Cary"* | 3 tools, 3 UIs | Chat handles 3 embedded apps in one view |

---

## 🎯 Edge Cases to Stress-Test

| Query | Why it matters |
|---|---|
| *"show kpis"* (lowercase, abbreviated) | Tests LLM's loose matching |
| *"asdf qwerty"* | Should fallback gracefully, no tool invoked |
| *"Show me weather for Mars"* | Invalid city → server error handled |
| *"KPIs for next year"* | Invalid period → normalizer falls back to default |
| *"Compare Facebook"* (only 1 channel) | zod min(2) validation error |
| *"Create a campaign"* (missing required args) | LLM should ask clarifying question or fail safely |
| *"What's 2 + 2?"* | Non-tool query → LLM answers directly |

---

## 🧪 Quick Smoke Test (5-minute run)

Run these 5 back-to-back to validate the whole stack in under a minute:

1. *"Show me marketing KPIs for last month"* → Marketing dashboard appears
2. *"Weather in Cary in Fahrenheit"* → Weather UI with °F
3. *"Compare Google vs Facebook"* → Comparison chart
4. *"Any alerts?"* → Alert list
5. *"List my tasks"* → Kanban board

If all 5 render correctly, host + all 3 servers + LLM + AppBridge are healthy.

---

## 📋 Coverage Checklist

- [x] **Argument extraction** (period, channel, unit, chartType)
- [x] **Enum validation** (period values, chartType values)
- [x] **Multi-channel arrays** (compare-channels)
- [x] **Mutation tools** (create, update, delete)
- [x] **No-arg tools** (get-alerts, get-clients)
- [x] **Follow-up context** (unit flip, chart flip, period flip)
- [x] **Cross-server routing** (weather + marketing + tasks)
- [x] **Invalid input handling** (unknown city, missing args)
