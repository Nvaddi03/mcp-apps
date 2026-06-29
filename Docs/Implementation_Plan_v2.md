# 🚀 MCP Chat Platform — Implementation Plan v2 (Official MCP Apps Spec)

> **Updated to align with the official MCP Apps extension specification**
> - SDK: `@modelcontextprotocol/ext-apps` (v1.1.2)
> - Spec: [2026-01-26 Stable](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx)
> - Docs: [apps.extensions.modelcontextprotocol.io](https://apps.extensions.modelcontextprotocol.io/api/)

---

## 📌 Project Overview

Build a **full-stack MCP Chat Platform** — a chat host that can:
1. Connect to **MCP App Servers** (each server exposes tools with interactive UIs)
2. Show a `+` button → user selects an app → app's tool is called
3. Render the app's **interactive HTML View** (charts, maps, forms, dashboards) **inline in the chat** inside a sandboxed iframe
4. Support **bidirectional communication** — the View can call server tools, the host can push data to the View

> This is exactly how ChatGPT renders Zillow listings, and how Claude Desktop renders MCP Apps — we're building our own host.

---

## 🧠 Key Concepts (from Official Spec)

### What is an MCP App?

An MCP App = **Tool + UI Resource**. That's it. Two things tied together:

```
┌─────────────────────────────────────────────────────────────────┐
│  MCP APP = Tool + UI Resource                                   │
│                                                                 │
│  1. TOOL (registered on MCP Server)                             │
│     {                                                           │
│       name: "get-marketing-kpis",                               │
│       description: "Returns marketing KPI data",                │
│       _meta: {                                                  │
│         ui: {                                                   │
│           resourceUri: "ui://get-marketing-kpis/mcp-app.html"   │
│         }                                                       │
│       }                                                         │
│     }                                                           │
│                                                                 │
│  2. UI RESOURCE (HTML page served by MCP Server)                │
│     uri: "ui://get-marketing-kpis/mcp-app.html"                │
│     mimeType: "text/html;profile=mcp-app"                      │
│     content: <bundled HTML + JS + CSS>                          │
│                                                                 │
│  The _meta.ui.resourceUri links the tool to its View.           │
│  The host renders the View in a sandboxed iframe.               │
└─────────────────────────────────────────────────────────────────┘
```

### How Communication Works

```
┌──────────────┐      postMessage       ┌──────────────────┐       MCP        ┌──────────────┐
│   MCP App    │◄──────(JSON-RPC)──────►│   Host (Chat)    │◄───(HTTP/stdio)──►│  MCP Server  │
│   (iframe)   │                        │   (our app)      │                   │  (Node.js)   │
│              │                        │                  │                   │              │
│  App class   │   ontoolresult         │   AppBridge      │   tools/call      │  McpServer   │
│  .connect()  │   .callServerTool()    │   .sendToolInput │   resources/read  │  .tool()     │
│  .ontoolresult│  .sendMessage()       │   .sendToolResult│                   │  .resource() │
└──────────────┘                        └──────────────────┘                   └──────────────┘
```

### The `App` Class (Client-Side, inside iframe)

```typescript
import { App } from "@modelcontextprotocol/ext-apps";

const app = new App({ name: "My App", version: "1.0.0" });

// Receive tool results from server (set BEFORE connect)
app.ontoolresult = (result) => {
  // result.content = [{ type: "text", text: "..." }, ...]
  // Use this data to render your UI (charts, cards, etc.)
};

// Receive tool input arguments (streaming support)
app.ontoolinput = (input) => {
  // input.arguments = { period: "last_week", channel: "facebook" }
};

// Call another tool on the same server
const result = await app.callServerTool({
  name: "get-ad-performance",
  arguments: { channel: "facebook" }
});

// Send a message to the host's conversation
app.sendMessage({ content: "User selected Facebook campaign" });

// Open a link in the host's browser
app.sendOpenLink({ url: "https://dashboard.example.com" });

// Connect to host (starts JSON-RPC handshake via postMessage)
app.connect();
```

### Server-Side Registration

```typescript
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const server = new McpServer({ name: "Marketing Dashboard", version: "1.0.0" });

const resourceUri = "ui://get-marketing-kpis/mcp-app.html";

// Register tool with UI metadata
registerAppTool(server, "get-marketing-kpis", {
  title: "Marketing KPIs",
  description: "Shows an interactive dashboard with marketing KPIs, charts, and drill-downs",
  inputSchema: {
    type: "object",
    properties: {
      period: { type: "string", enum: ["today","last_week","last_month"], default: "today" }
    }
  },
  _meta: { ui: { resourceUri } }  // ← Links tool to its View
}, async (args) => {
  // Return data that the View will render
  const kpis = getMarketingData(args.period);
  return { content: [{ type: "text", text: JSON.stringify(kpis) }] };
});

// Register the UI resource (bundled HTML)
registerAppResource(server, resourceUri, resourceUri, {
  mimeType: RESOURCE_MIME_TYPE  // "text/html;profile=mcp-app"
}, async () => {
  const html = await fs.readFile("dist/mcp-app.html", "utf-8");
  return { contents: [{ uri: resourceUri, mimeType: RESOURCE_MIME_TYPE, text: html }] };
});
```

### Host-Side (AppBridge)

```typescript
import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";

// 1. Connect to MCP Server
const client = new Client({ name: "MCP Chat", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(serverUrl));

// 2. Call a tool
const result = await client.callTool({ name: "get-marketing-kpis", arguments: { period: "today" } });

// 3. Fetch UI resource
const resource = await client.readResource({ uri: "ui://get-marketing-kpis/mcp-app.html" });
const html = resource.contents[0].text; // Bundled HTML

// 4. Render in iframe + setup AppBridge
const appBridge = new AppBridge(client, { name: "Host", version: "1.0.0" }, capabilities, options);
await appBridge.connect(new PostMessageTransport(iframe.contentWindow, iframe.contentWindow));
appBridge.sendToolInput({ arguments: { period: "today" } });
appBridge.sendToolResult(result);
```

---

## 🏗️ Architecture (Official Spec-Aligned)

### System Architecture

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         OUR CHAT HOST (React)                          │
│                                                                        │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                         Chat Window                              │   │
│  │                                                                  │   │
│  │  🤖 "Here are today's marketing KPIs..."                        │   │
│  │  ┌────────────────────────────────────────────────────────────┐  │   │
│  │  │         SANDBOXED IFRAME (MCP App View)                    │  │   │
│  │  │                                                            │  │   │
│  │  │   ┌────────────┬────────────┬────────────┐                 │  │   │
│  │  │   │ 💰 CAC     │ 📈 ROI    │ 💵 Spend   │                 │  │   │
│  │  │   │  $42.50    │   3.2x    │  $12,500   │                 │  │   │
│  │  │   │  ↓12% ✅   │  ↑15% ✅   │  ↑8% ⚠️    │                 │  │   │
│  │  │   └────────────┴────────────┴────────────┘                 │  │   │
│  │  │                                                            │  │   │
│  │  │   📈 [Interactive Chart.js Line Chart]                     │  │   │
│  │  │                                                            │  │   │
│  │  │   🏠 [Scrollable Card Carousel with Click Actions]         │  │   │
│  │  │                                                            │  │   │
│  │  │   [View Full Dashboard →]  [Export CSV]  [Refresh]         │  │   │
│  │  │                                                            │  │   │
│  │  │   ← All rendered INSIDE the iframe, by the App's HTML →    │  │   │
│  │  └──────────────────────┬─────────────────────────────────────┘  │   │
│  │                         │ postMessage (JSON-RPC)                 │   │
│  │                         ▼                                        │   │
│  │                    ┌─────────────┐                                │   │
│  │                    │  AppBridge  │ (from @ext-apps/app-bridge)    │   │
│  │                    └──────┬──────┘                                │   │
│  └───────────────────────────┼──────────────────────────────────────┘   │
│                              │                                          │
│  ┌───────────────────────────▼──────────────────────────────────────┐   │
│  │              MCP Client (@modelcontextprotocol/sdk)             │   │
│  │                                                                  │   │
│  │  • Connects to MCP Servers (Streamable HTTP or stdio)           │   │
│  │  • Lists tools → finds ones with _meta.ui (= MCP Apps)          │   │
│  │  • Calls tools → gets data results                              │   │
│  │  • Reads resources → gets UI HTML                               │   │
│  └───────────────────────────┬──────────────────────────────────────┘   │
└──────────────────────────────┼──────────────────────────────────────────┘
                               │ HTTP (Streamable HTTP transport)
                               │
     ┌─────────────────────────▼──────────────────────────────────┐
     │              MCP APP SERVERS (separate processes)          │
     │                                                            │
     │  ┌──────────────────────────────────────────────────────┐  │
     │  │  📊 Marketing Dashboard Server (port 3001)           │  │
     │  │    Tools: get-marketing-kpis, get-ad-performance     │  │
     │  │    Resources: ui://get-marketing-kpis/mcp-app.html   │  │
     │  │    View: React app with Chart.js, stat grids         │  │
     │  └──────────────────────────────────────────────────────┘  │
     │                                                            │
     │  ┌──────────────────────────────────────────────────────┐  │
     │  │  ☁️ Weather App Server (port 3002)                   │  │
     │  │    Tools: get-weather, get-forecast                  │  │
     │  │    Resources: ui://get-weather/mcp-app.html          │  │
     │  │    View: Weather cards, Leaflet map, forecasts       │  │
     │  └──────────────────────────────────────────────────────┘  │
     │                                                            │
     │  ┌──────────────────────────────────────────────────────┐  │
     │  │  ✅ Task Manager Server (port 3003)                  │  │
     │  │    Tools: get-tasks, create-task, complete-task       │  │
     │  │    Resources: ui://get-tasks/mcp-app.html            │  │
     │  │    View: Kanban board, task cards, drag-and-drop     │  │
     │  └──────────────────────────────────────────────────────┘  │
     └────────────────────────────────────────────────────────────┘
```

### Security: Double-Iframe Sandbox Pattern

```
Host (our React app, port 5173)
  └── Outer iframe (sandbox proxy, port 5174) — separate origin
        └── Inner iframe (srcdoc) — the actual MCP App HTML
              • Cannot access host DOM
              • Cannot read host cookies
              • Cannot navigate parent page
              • Communicates ONLY via postMessage
```

---

## 📂 Folder Structure

```
MCPApps/
├── package.json                         ← Root workspace
├── .env                                 ← Server URLs, ports
├── Docs/                                ← Documentation
│
├── host/                                ← THE CHAT HOST (our main app)
│   ├── package.json
│   ├── vite.config.ts
│   ├── index.html
│   ├── sandbox.html                     ← Outer sandbox proxy iframe
│   ├── tsconfig.json
│   └── src/
│       ├── main.tsx                     ← React entry point
│       ├── App.tsx                      ← Main layout
│       ├── App.css
│       ├── implementation.ts            ← MCP Client + AppBridge logic
│       ├── components/
│       │   ├── ChatWindow.tsx           ← Message list + scroll
│       │   ├── MessageBubble.tsx        ← Text + embedded iframe View
│       │   ├── ChatInput.tsx            ← Input + [+] button + Send
│       │   ├── PlusMenu.tsx             ← Dropdown: Apps option
│       │   ├── AppSelector.tsx          ← Modal listing MCP App servers
│       │   ├── ActiveAppsBar.tsx        ← Shows connected servers
│       │   ├── AppView.tsx              ← ⭐ Renders MCP App in sandbox iframe
│       │   └── DetailPanel.tsx          ← Fullscreen/expanded view of an app
│       ├── services/
│       │   ├── mcpClient.ts             ← Connect to MCP servers, list tools
│       │   └── appBridgeManager.ts      ← Manage AppBridge instances per iframe
│       └── styles/
│           ├── chat.css
│           └── app-view.css
│
├── servers/                              ← MCP APP SERVERS (one per app)
│   │
│   ├── marketing-dashboard/             ← 📊 Marketing Dashboard MCP App Server
│   │   ├── package.json
│   │   ├── main.ts                      ← Server entry (HTTP + stdio)
│   │   ├── server.ts                    ← Tool + Resource registration
│   │   ├── data.ts                      ← Mock marketing data
│   │   ├── mcp-app.html                 ← View HTML entry
│   │   ├── src/
│   │   │   └── mcp-app.tsx              ← View app (React + Chart.js)
│   │   ├── vite.config.ts               ← Bundles View to single HTML
│   │   ├── tsconfig.json
│   │   └── tsconfig.server.json
│   │
│   ├── weather-app/                     ← ☁️ Weather MCP App Server
│   │   ├── package.json
│   │   ├── main.ts
│   │   ├── server.ts
│   │   ├── data.ts
│   │   ├── mcp-app.html
│   │   ├── src/
│   │   │   └── mcp-app.tsx              ← View app (Leaflet map + cards)
│   │   ├── vite.config.ts
│   │   ├── tsconfig.json
│   │   └── tsconfig.server.json
│   │
│   └── task-manager/                    ← ✅ Task Manager MCP App Server
│       ├── package.json
│       ├── main.ts
│       ├── server.ts
│       ├── data.ts
│       ├── mcp-app.html
│       ├── src/
│       │   └── mcp-app.tsx              ← View app (Kanban board)
│       ├── vite.config.ts
│       ├── tsconfig.json
│       └── tsconfig.server.json
│
└── Docs/
    ├── Implementation_Plan_v2.md        ← THIS FILE
    └── ...
```

---

## 🔄 User Flow (Official Spec)

### Flow 1: Adding an App

```
User clicks [+] button
        │
        ▼
Plus Menu: "📱 Apps"
        │
        ▼
App Selector Modal opens, showing available MCP servers:
  ┌────────────────────────────────────────────────┐
  │  Available MCP Apps                            │
  │                                                │
  │  📊 Marketing Dashboard              [Add]    │
  │  "Interactive KPI dashboard with charts"       │
  │  Tools: get-marketing-kpis, get-ad-performance │
  │                                                │
  │  ☁️ Weather App                       [Add]    │
  │  "Weather data with maps and forecasts"        │
  │  Tools: get-weather, get-forecast              │
  │                                                │
  │  ✅ Task Manager                      [Add]    │
  │  "Kanban board for task management"            │
  │  Tools: get-tasks, create-task                 │
  └────────────────────────────────────────────────┘
        │
User clicks [Add] on Marketing Dashboard
        │
        ▼
Host connects to MCP Server at http://localhost:3001/mcp
  → client.connect(new StreamableHTTPClientTransport(url))
  → client.listTools() → finds tools with _meta.ui
  → Server added to active apps bar
  → System message: "📊 Marketing Dashboard connected!"
```

### Flow 2: Interacting with an App

```
User types: "Show me today's marketing KPIs"
        │
        ▼
Host matches to tool "get-marketing-kpis" on connected server
        │
        ▼
1. HOST calls tool:
   const result = await client.callTool({
     name: "get-marketing-kpis",
     arguments: { period: "today" }
   });
   // result.content = [{ type: "text", text: '{"cac":42.50,"roi":3.2,...}' }]
        │
2. HOST fetches UI resource:
   const resource = await client.readResource({
     uri: "ui://get-marketing-kpis/mcp-app.html"
   });
   // resource.contents[0].text = "<html>...bundled app...</html>"
        │
3. HOST renders iframe:
   • Creates sandboxed iframe with the HTML
   • Sets up AppBridge for postMessage communication
   • Sends tool input + result to the iframe
        │
4. INSIDE IFRAME (the MCP App View):
   • App class receives ontoolresult callback
   • Parses the JSON data
   • Renders interactive Chart.js charts, KPI cards, tables
   • User can click buttons → app.callServerTool() for more data
   • User can click links → app.sendOpenLink({ url }) opens in browser
        │
        ▼
User sees rich, interactive dashboard INLINE in the chat!
```

### Flow 3: Bidirectional Communication (The Zillow Effect)

```
Inside the Marketing Dashboard iframe:

  User clicks "View Facebook Campaign Details" button
        │
        ▼
  App calls: app.callServerTool({
    name: "get-ad-performance",
    arguments: { channel: "facebook", detailed: true }
  });
        │
        ▼
  AppBridge proxies this to the MCP Server
  Server returns detailed Facebook data
        │
        ▼
  App receives result via ontoolresult
  Updates its UI: shows detailed breakdown, sub-charts, links
        │
  User clicks "Open in Facebook Ads Manager →"
        │
        ▼
  App calls: app.sendOpenLink({
    url: "https://business.facebook.com/adsmanager/..."
  });
        │
        ▼
  Host opens URL in new browser tab (just like Zillow on ChatGPT!)
```

---

## 🎆 Rich Views (The WOW Factor)

Since each MCP App's View is a **full HTML page** rendered in an iframe, it can contain **anything a web page can**:

### Marketing Dashboard View (`servers/marketing-dashboard/src/mcp-app.tsx`)

```
┌──────────────────────────────────────────────────────────────┐
│  📊 Marketing Dashboard                    [↗ Fullscreen]   │
│──────────────────────────────────────────────────────────────│
│                                                              │
│  ┌────────────┬────────────┬────────────┬────────────┐      │
│  │ 💰 CAC     │ 📈 ROI    │ 💵 Spend   │ 🎯 Conv%   │      │
│  │  $42.50    │   3.2x    │  $12,500   │   4.8%     │      │
│  │  ↓12% ✅   │  ↑15% ✅   │  ↑8% ⚠️    │  ↓2% ⚠️    │      │
│  └────────────┴────────────┴────────────┴────────────┘      │
│                                                              │
│  📈 KPI Trend (Last 30 Days)              [Line|Bar|Pie]    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                    Chart.js                          │   │
│  │         ╭──╮                                         │   │
│  │      ╭──╯  ╰──╮     Interactive!                     │   │
│  │   ╭──╯        ╰──╮  Hover for tooltips               │   │
│  │╭──╯              ╰──╮ Click to drill-down            │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
│  📱 Channel Performance                                      │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐        │
│  │  Facebook    │ │  Google      │ │  LinkedIn    │  ← →   │
│  │  $2,400      │ │  $3,100      │ │  $1,800      │        │
│  │  1,200 clicks│ │  2,800 clicks│ │  650 clicks  │        │
│  │  CTR: 2.1%   │ │  CTR: 3.4%   │ │  CTR: 1.8%   │        │
│  │ [Details →]  │ │ [Details →]  │ │ [Details →]  │        │
│  │ [Open Ads ↗] │ │ [Open Ads ↗] │ │ [Open Ads ↗] │        │
│  └──────────────┘ └──────────────┘ └──────────────┘        │
│                                                              │
│  [📥 Export CSV]  [📊 Open Full Dashboard ↗]  [🔄 Refresh]  │
└──────────────────────────────────────────────────────────────┘

All of this renders INSIDE the iframe!
• Chart.js for interactive charts
• Click "Details →" → calls app.callServerTool() for drill-down
• Click "Open Ads ↗" → calls app.sendOpenLink() to redirect
• Click "Export CSV" → downloads data
• Click "↗ Fullscreen" → requests display mode change
```

### Weather App View (`servers/weather-app/src/mcp-app.tsx`)

```
┌──────────────────────────────────────────────────────────────┐
│  ☁️ Weather                                                  │
│──────────────────────────────────────────────────────────────│
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              🗺️ Leaflet.js Interactive Map           │   │
│  │                                                      │   │
│  │        📍 New York                                    │   │
│  │              72°F ☀️ Sunny                            │   │
│  │                        📍 Chicago                     │   │
│  │                          58°F 🌧️                      │   │
│  │                                                      │   │
│  │  Click markers for details!                          │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
│  🌡️ 5-Day Forecast                                           │
│  ┌──────┬──────┬──────┬──────┬──────┐                       │
│  │ Mon  │ Tue  │ Wed  │ Thu  │ Fri  │                       │
│  │  ☀️  │  ⛅  │  🌧️  │  ☀️  │  ☀️  │                       │
│  │ 72°  │ 68°  │ 55°  │ 70°  │ 75°  │                       │
│  └──────┴──────┴──────┴──────┴──────┘                       │
│                                                              │
│  [🔍 Search City]  [📍 Use My Location]                      │
└──────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Implementation Phases

### Phase 1: Project Setup & Infrastructure
**Duration: ~1 hour | Priority: HIGH**

| # | Task | Description |
|---|------|-------------|
| 1.1 | Root workspace setup | `package.json` with workspace scripts for host + all servers |
| 1.2 | Environment config | `.env` with server URLs and ports |
| 1.3 | Install SDKs | `@modelcontextprotocol/ext-apps`, `@modelcontextprotocol/sdk` |

### Phase 2: First MCP App Server (Marketing Dashboard)
**Duration: ~2 hours | Priority: HIGH**

| # | Task | File(s) | Description |
|---|------|---------|-------------|
| 2.1 | Server entry | `servers/marketing-dashboard/main.ts` | Express + MCP server on port 3001 |
| 2.2 | Tool + resource registration | `servers/marketing-dashboard/server.ts` | `registerAppTool()` + `registerAppResource()` |
| 2.3 | Mock data | `servers/marketing-dashboard/data.ts` | KPI data, ad performance, channel data |
| 2.4 | View HTML entry | `servers/marketing-dashboard/mcp-app.html` | HTML page for the View |
| 2.5 | View app (React) | `servers/marketing-dashboard/src/mcp-app.tsx` | Interactive dashboard with Chart.js |
| 2.6 | Vite config | `servers/marketing-dashboard/vite.config.ts` | Bundle View to single HTML file |
| 2.7 | TypeScript config | `tsconfig.json`, `tsconfig.server.json` | Separate configs for server + view |
| 2.8 | Build & test | | Build, run server, verify with basic-host |

### Phase 3: Chat Host Application
**Duration: ~3 hours | Priority: HIGH**

| # | Task | File(s) | Description |
|---|------|---------|-------------|
| 3.1 | Vite + React project | `host/` | Initialize React + TypeScript project |
| 3.2 | MCP Client service | `host/src/services/mcpClient.ts` | Connect to servers, list tools, call tools, read resources |
| 3.3 | AppBridge manager | `host/src/services/appBridgeManager.ts` | Create/manage AppBridge per tool call |
| 3.4 | Sandbox proxy | `host/sandbox.html` | Outer iframe for security isolation |
| 3.5 | Implementation core | `host/src/implementation.ts` | Connect, call tool, render iframe, setup AppBridge |
| 3.6 | Chat Window | `host/src/components/ChatWindow.tsx` | Message list with text + embedded iframes |
| 3.7 | Message Bubble | `host/src/components/MessageBubble.tsx` | Text messages + AppView embed |
| 3.8 | AppView component | `host/src/components/AppView.tsx` | ⭐ Renders MCP App in sandboxed iframe |
| 3.9 | Chat Input | `host/src/components/ChatInput.tsx` | Input + [+] button + Send |
| 3.10 | Plus Menu | `host/src/components/PlusMenu.tsx` | Dropdown with "Apps" option |
| 3.11 | App Selector | `host/src/components/AppSelector.tsx` | Modal listing available MCP servers |
| 3.12 | Active Apps Bar | `host/src/components/ActiveAppsBar.tsx` | Shows connected servers |
| 3.13 | Styling | `host/src/styles/` | Modern, polished chat UI |

### Phase 4: Additional MCP App Servers
**Duration: ~2 hours | Priority: MEDIUM**

| # | Task | Description |
|---|------|-------------|
| 4.1 | Weather App Server | Leaflet map, weather cards, forecast charts |
| 4.2 | Task Manager Server | Kanban board, task cards, create/complete actions |

### Phase 5: Integration, Polish & Testing
**Duration: ~1.5 hours | Priority: HIGH**

| # | Task | Description |
|---|------|-------------|
| 5.1 | End-to-end testing | Connect host to all 3 servers, test all flows |
| 5.2 | Fullscreen mode | Support display mode toggle (inline ↔ fullscreen) |
| 5.3 | Theme support | Pass theme (dark/light) to Views via host context |
| 5.4 | Error handling | Graceful errors for server disconnects, tool failures |
| 5.5 | Loading states | Typing indicator, iframe loading skeleton |
| 5.6 | Welcome experience | Initial greeting + server discovery |

---

## 📋 Key Dependencies

### Host (`host/package.json`)
```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.x",
    "@modelcontextprotocol/ext-apps": "^1.1.2",
    "react": "^18.x",
    "react-dom": "^18.x"
  },
  "devDependencies": {
    "typescript": "^5.x",
    "vite": "^5.x",
    "@types/react": "^18.x"
  }
}
```

### Each MCP App Server (`servers/*/package.json`)
```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.x",
    "@modelcontextprotocol/ext-apps": "^1.1.2",
    "express": "^4.x",
    "cors": "^2.x"
  },
  "devDependencies": {
    "typescript": "^5.x",
    "vite": "^5.x",
    "vite-plugin-singlefile": "^0.x",
    "tsx": "^4.x",
    "concurrently": "^8.x",
    "cross-env": "^7.x"
  }
}
```

### View-specific (inside each server's View)
```
Marketing Dashboard: chart.js, react, react-dom
Weather App:         leaflet, react-leaflet, react, react-dom
Task Manager:        react, react-dom (drag-and-drop)
```

---

## ⚙️ Technology Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Host Frontend** | React + Vite + TypeScript | Modern, fast, type-safe |
| **Host ↔ App Communication** | AppBridge + PostMessageTransport | Official MCP Apps SDK |
| **Host ↔ Server Communication** | MCP SDK Client + StreamableHTTP | Official MCP protocol transport |
| **App Servers** | McpServer + Express | Standard MCP server with HTTP transport |
| **App Views** | React + Vite (bundled to single HTML) | Rich interactive UIs |
| **Charts** | Chart.js | Inside app Views (iframe) |
| **Maps** | Leaflet.js | Inside weather View (iframe) |
| **Security** | Double-iframe sandbox | Follows official spec pattern |
| **Bundling** | vite-plugin-singlefile | Bundles each View to one HTML file |

---

## 🚦 How to Run

```bash
# 1. Install all dependencies
npm install

# 2. Build all MCP App servers
npm run build:servers

# 3. Start all MCP App servers
npm run start:servers
# → Marketing Dashboard: http://localhost:3001/mcp
# → Weather App:         http://localhost:3002/mcp
# → Task Manager:        http://localhost:3003/mcp

# 4. Start the Chat Host
npm run start:host
# → Chat UI: http://localhost:5173

# 5. In the chat, click [+] → Apps → Add servers
```

---

## 🆚 What Changed from v1 Plan

| Aspect | v1 (Custom) | v2 (Official Spec) |
|--------|------------|-------------------|
| **Architecture** | Single Express server with plugin folders | Separate MCP servers per app |
| **Communication** | REST API calls | MCP Protocol (Streamable HTTP + postMessage) |
| **UI Rendering** | Custom React block components | Full HTML Views in sandboxed iframes |
| **Rich Responses** | JSON blocks → React components | Complete web apps (HTML+JS+CSS) |
| **Framework** | Custom plugin system | Official `@modelcontextprotocol/ext-apps` SDK |
| **Security** | None | Double-iframe sandbox (official pattern) |
| **Compatibility** | Only our chat | Works with Claude, ChatGPT, VS Code, etc. |
| **Interactivity** | Click → new API call | `app.callServerTool()` for live drill-downs |
| **External Links** | href links | `app.sendOpenLink()` (host-controlled) |

### Why This Matters
Your MCP Apps built with the official spec will **also work in Claude Desktop, ChatGPT, VS Code, and any MCP-compatible host** — not just your custom chat. That's the power of following the standard!

---

## 🔮 Future Enhancements

| Feature | Description |
|---------|-------------|
| **stdio transport** | Run servers as child processes instead of HTTP |
| **Server discovery** | Auto-discover servers via config file |
| **LLM integration** | Add OpenAI/Claude for natural language → tool matching |
| **Real APIs** | Connect marketing server to HubSpot, Google Analytics |
| **Authentication** | OAuth2 for server connections |
| **Chat history** | Persist sessions with embedded View snapshots |
| **Server marketplace** | Browse and install community MCP App servers |
| **Publish to npm** | Publish servers as `@yourorg/server-*` packages |

---

## ✅ Ready to Build?

This plan follows the **official MCP Apps specification** exactly. The implementation will proceed:

1. **Phase 1** → Project setup & SDK installation 🔧
2. **Phase 2** → Marketing Dashboard MCP App Server (first working app!) 📊
3. **Phase 3** → Chat Host (the main UI with AppBridge) 🖥️
4. **Phase 4** → Weather + Task Manager servers ☁️✅
5. **Phase 5** → Integration, polish & testing ✨

**Key Advantage:** Every app we build will work in **Claude Desktop, ChatGPT, VS Code** — not just our chat!

**Estimated Total Time: ~9-10 hours of focused development**

Say **"Let's start building"** to begin!
