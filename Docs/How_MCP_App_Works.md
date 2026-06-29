# How MCP App Works — Step-by-Step Walkthrough

> A clear, sequential explanation of what happens when a user types a message in our chat and sees an interactive app appear. Use this to explain to clients.

---

## 🎬 The Scenario

**User types in chat:** *"show me marketing KPIs for last month"*
**User sees on screen:** a text summary **+** an interactive marketing dashboard with CAC, ROAS, spend charts, and channel breakdowns.

What happens in between? Let's break it down into **9 clear steps.**

---

## 📊 Sequence Diagram (What Happens in Order)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Chat as Chat UI<br/>(Host)
    participant LLM as LLM Classifier<br/>(GPT-4o-mini)
    participant Client as MCP Client
    participant Server as Marketing<br/>MCP Server
    participant DB as SQLite DB<br/>(Prisma)
    participant Bridge as App Bridge
    participant Iframe as Sandboxed<br/>iframe

    User->>Chat: "show marketing KPIs for last month"
    Chat->>LLM: classify intent + extract args
    LLM-->>Chat: { tool: "get-marketing-kpis",<br/>args: { period: "last_month" } }
    Note over Chat: Args Normalizer verifies<br/>period + chart type

    Chat->>Client: invokeTool("get-marketing-kpis", args)
    Client->>Server: JSON-RPC: tools/call
    Server->>DB: Prisma query<br/>(campaigns, spend, conversions)
    DB-->>Server: aggregated KPI rows
    Server-->>Client: { text, _meta.ui.resourceUri }
    Client-->>Chat: tool result

    Chat->>Chat: Render text summary
    Chat->>Client: resources/read(ui://get-marketing-kpis/mcp-app.html)
    Client->>Server: JSON-RPC: resources/read
    Server-->>Client: HTML bundle (single-file)
    Client-->>Bridge: mount iframe with HTML

    Bridge->>Iframe: srcdoc = HTML,<br/>sandbox = allow-scripts
    Iframe->>Bridge: postMessage: getToolPayload
    Bridge-->>Iframe: { args, result }
    Iframe->>User: 🎨 Interactive dashboard<br/>with CAC / ROAS / charts
```

---

## 🪜 Step-by-Step Narration

### **Step 1 — User types in the chat**
The user writes a natural-language query: *"show me marketing KPIs for last month."*
The `ChatApp` component captures this and adds it to the conversation history.

> 💬 **Say to client:** "Just like ChatGPT — user types in natural language, no menus, no filters, no drill-down clicks."

---

### **Step 2 — LLM classifies the intent**
The host sends the query + list of connected apps' tools to **GPT-4o-mini** with a system prompt:
*"Pick the right tool and extract arguments."*

The LLM responds:
```json
{
  "tool": "get-marketing-kpis",
  "args": { "period": "last_month", "chartType": "auto" },
  "summary": "Fetching marketing KPIs for last month"
}
```

> 💬 **Say to client:** "The LLM acts as a smart router — it doesn't invent numbers; it just picks which tool should answer and extracts structured parameters like the time period."

---

### **Step 3 — Args Normalizer double-checks**
A deterministic rule-based layer re-scans the user text:
- Did they say "last month", "this quarter", "today"? → normalize to `period` enum
- Did they say "pie chart", "bar chart"? → set `chartType` accordingly
- Did they mention a channel (Google, Facebook, LinkedIn)? → add `channel` filter

This catches cases where the LLM might miss subtle cues.

> 💬 **Say to client:** "Safety net — for critical args like period and channel, we don't trust the LLM blindly."

---

### **Step 4 — MCP Client makes the tool call**
The host's `MCP Client` sends a **JSON-RPC request** to the Marketing server over HTTP:
```json
POST http://localhost:3001/mcp
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "get-marketing-kpis",
    "arguments": { "period": "last_month", "chartType": "auto" }
  }
}
```

> 💬 **Say to client:** "Standard MCP protocol — any MCP-compatible client could call this same server. Nothing proprietary."

---

### **Step 5 — Server queries the database**
The Marketing MCP server:
1. Parses the `period` → date range filter
2. Runs **Prisma** queries against SQLite:
   - Total spend, clicks, impressions, conversions
   - CAC, ROAS, CTR calculations
   - Per-channel breakdown (Google, Facebook, LinkedIn, TikTok…)
   - Daily trend data for charts
3. Aggregates ~12 campaigns' data

> 💬 **Say to client:** "The server owns the business logic — SQL queries, calculations, data joins. All inside the domain team's codebase."

---

### **Step 6 — Server returns BOTH text + UI hint**
The server responds with two things:
```json
{
  "content": [
    { "type": "text", "text": "{\"totalSpend\":125000,\"cac\":42.50,\"roas\":3.8,\"channels\":[...],...}" }
  ],
  "_meta": {
    "ui": { "resourceUri": "ui://get-marketing-kpis/mcp-app.html" }
  }
}
```

- **`content`** — full KPI JSON (for summary + for the UI to consume)
- **`_meta.ui.resourceUri`** — pointer to the interactive dashboard

> 💬 **Say to client:** "This is the magic — the server says 'here's the numbers, AND here's a full dashboard UI to show them.' One response, two artifacts."

---

### **Step 7 — Host renders text summary**
The host's `Result Formatter` parses the JSON and writes a friendly one-liner in chat:
> *"📊 Last month: $125K spend, CAC $42.50, ROAS 3.8× — Google leading at $48K spend, 4.2× ROAS"*

This gives the user an **instant answer** even before the full dashboard loads.

---

### **Step 8 — Host fetches the UI bundle**
Seeing the `resourceUri`, the host calls:
```json
{ "method": "resources/read", "params": { "uri": "ui://get-marketing-kpis/mcp-app.html" } }
```

The server returns a **single-file HTML bundle** (~500KB) containing React + Chart.js + the dashboard UI, all inlined. Mime type: `text/html+skybridge`.

> 💬 **Say to client:** "The dashboard UI is shipped BY the Marketing server. The Marketing team owns their look & feel — colors, charts, drill-down behavior. Our chat host doesn't know or care what's inside."

---

### **Step 9 — iframe mounts + AppBridge connects**
The host:
1. Creates a **sandboxed `<iframe>`** (only `allow-scripts`, no storage/cookie access)
2. Injects the HTML via `srcdoc`
3. Sets up **AppBridge** using `PostMessageTransport` for bidirectional JSON-RPC

The iframe loads, asks AppBridge for its payload:
```json
{ "args": { "period": "last_month", "chartType": "auto" },
  "result": { "totalSpend": 125000, "cac": 42.50, "roas": 3.8,
              "channels": [...], "dailyTrend": [...], ... } }
```

React renders the full marketing dashboard:
- 🎯 KPI tiles (CAC, ROAS, Spend, Conversions)
- 📈 Line chart of daily trend
- 🥧 Pie chart of channel split
- 📋 Sortable campaign table
- 🔄 Chart-type toggle (line / bar / pie / radar / polar)

> 💬 **Say to client:** "End-to-end, the user's question became a full interactive dashboard — charts they can click, campaigns they can sort, channels they can filter. Without leaving the chat window."

---

## 🔄 The Full Loop — Summarized

```
┌──────────────────────────────────────────────────────────────┐
│ 1. User types "show marketing KPIs for last month"           │
│ 2. LLM picks tool "get-marketing-kpis" + period              │
│ 3. Normalizer verifies period + chart type                   │
│ 4. MCP tools/call → Marketing server                         │
│ 5. Server runs Prisma queries on SQLite                      │
│ 6. Server returns KPI data + UI-resource pointer             │
│ 7. Host renders text summary ($125K spend, CAC $42.50)       │
│ 8. Host fetches dashboard bundle (resources/read)            │
│ 9. iframe mounts + AppBridge connects + dashboard renders    │
└──────────────────────────────────────────────────────────────┘
Total time: ~1.5 seconds (p50)
```

---

## 🎯 Three Key Insights for the Client

### Insight 1 — **Protocol, not plugin**
Everything above uses the **open MCP protocol**. Any MCP-compliant client (Claude Desktop, ChatGPT, ours) could call `get-marketing-kpis` and get the same data. **No vendor lock-in.**

### Insight 2 — **Servers ship their own UI**
The Marketing team builds their dashboard (charts, colors, drill-downs). The Weather team builds their map. The Tasks team builds their kanban. **They never touch host code** — plug-and-play apps.

### Insight 3 — **User intent propagates end-to-end**
When the user said *"for last month"*, that intent traveled:
- LLM → `period: "last_month"` arg → SQL date filter → aggregated rows → UI date range label

Change one word (*"last week"*, *"this quarter"*) and the entire response reshapes.

---

## 🎤 How to Narrate This in a Demo (60-second script)

> *"Watch the chat. I type **'show me marketing KPIs for last month'**. Behind the scenes, three things happen:*
>
> *First — the LLM reads my message and picks the right tool: `get-marketing-kpis`, with `period: last_month`. It knows which app and which time window.*
>
> *Second — our host calls the Marketing MCP server using standard JSON-RPC. The server runs SQL queries against our campaigns database, calculates CAC and ROAS across all channels, and returns the numbers along with a pointer to its dashboard UI.*
>
> *Third — the host fetches that dashboard as a self-contained HTML bundle, drops it into a sandboxed iframe, and connects it via postMessage. The result? I get a text summary — '$125K spend, ROAS 3.8×' — AND a full interactive dashboard with KPI tiles, a trend chart, a channel pie, a sortable campaign table. I can even switch between line, bar, pie, radar, or polar charts.*
>
> *All in about 1.5 seconds. All over open protocol. And here's the kicker — the Marketing team built this server in their own repo, in their own codebase. Our chat host has no idea what 'CAC' or 'ROAS' means. Plug any MCP server in — it just works."*

---

## 📋 What to Show On Screen During Narration

| Step | Show |
|---|---|
| 2 (LLM) | Browser console: `[LLM Result] { tool: "get-marketing-kpis", args: {...} }` |
| 4 (tools/call) | DevTools → Network → POST to `localhost:3001/mcp` |
| 6 (server response) | DevTools → Response tab showing KPI JSON + `_meta.ui.resourceUri` |
| 8 (resources/read) | DevTools → second POST fetching the HTML bundle |
| 9 (iframe) | Elements tab → `<iframe sandbox="allow-scripts" srcdoc="...">` |
| Bonus | Change chart type in UI → show that the iframe is truly interactive |

---

## 💡 Follow-up Queries to Demonstrate (build the story)

After showing the base dashboard, try these to show off LLM routing power:

| Query | What it proves |
|---|---|
| *"Show me just Google Ads performance"* | LLM adds `channel: "google"` filter — dashboard reshapes |
| *"Compare Google vs Facebook"* | LLM picks a **different tool** (`compare-channels`) — side-by-side charts |
| *"Show as pie chart"* | LLM sets `chartType: "pie"` — same data, different viz |
| *"Any alerts?"* | LLM routes to `get-alerts` — completely different tool, same chat |
| *"Export last month as CSV"* | LLM picks `export-report` — download link in chat |

---

## 📖 Related Docs

- [`Architecture_Diagram.md`](./Architecture_Diagram.md) — full architecture
- [`Tools_Catalog.md`](./Tools_Catalog.md) — all 25 tools
- [`Client_QA.md`](./Client_QA.md) — Q&A for advanced audiences
- [`Presentation.md`](./Presentation.md) — client-ready slides

---

**One-liner summary:**
> User types → LLM routes → Marketing MCP server queries SQLite and returns data + dashboard UI → host embeds the live dashboard in the chat. **Protocol does the heavy lifting; we orchestrate.**
