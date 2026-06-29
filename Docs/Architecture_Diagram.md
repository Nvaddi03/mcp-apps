# MCP Chat Platform — End-to-End Architecture

> Last updated: April 21, 2026

Full runtime architecture showing the **MCP App Framework** layer (SDK +
ext-apps extension), protocol primitives (tools, resources, UI mime type),
host-side AppBridge, transports, servers, and external services.

## Architecture Diagram

```mermaid
flowchart TB

U([User])

%% ── HOST ──
subgraph HOST["Host App (Browser — React + Vite)"]
  direction TB
  H1[ChatApp UI]
  H2[App Chips]
  H3[Message Renderer]
  H4[Result Formatter]
  H5[Inline MCP-App iframe]
end

%% ── INTENT ──
subgraph INTEL["Intent Classification"]
  direction TB
  I1[LLM Classifier<br/>gpt-4o-mini]
  I2[Rule-based Fallback]
  I3[Args Normalizer]
end

%% ── MCP APP FRAMEWORK (HOST SIDE) ──
subgraph FW_HOST["MCP App Framework — Host SDK"]
  direction TB
  F1["@modelcontextprotocol/sdk<br/>Client"]
  F2["@modelcontextprotocol/ext-apps<br/>AppBridge"]
  F3[PostMessageTransport]
  F4[UI Resource Loader<br/>ui://*/mcp-app.html]
end

%% ── MCP CLIENT LAYER ──
subgraph MCPC["MCP Client Layer"]
  direction TB
  M1[mcpClient.ts]
  M2[appBridgeManager.ts]
  M3[Connection Pool]
end

%% ── TRANSPORT ──
subgraph TRANS["MCP Transport"]
  direction TB
  T1[StreamableHTTP Client]
  T2[JSON-RPC 2.0]
  T3[StreamableHTTP Server]
  T4[Session Manager]
end

%% ── PROTOCOL PRIMITIVES ──
subgraph PROTO["MCP Protocol Primitives"]
  direction TB
  P1["tools/list + tools/call"]
  P2["resources/list + resources/read"]
  P3["UI mime: text/html+skybridge"]
  P4["_meta.ui.resourceUri"]
end

%% ── MCP APP FRAMEWORK (SERVER SIDE) ──
subgraph FW_SRV["MCP App Framework — Server SDK"]
  direction TB
  G1["@modelcontextprotocol/sdk<br/>McpServer"]
  G2["registerAppTool()"]
  G3["registerAppResource()"]
  G4["RESOURCE_MIME_TYPE"]
end

%% ── MCP SERVERS ──
subgraph SERVERS["MCP App Servers (Node + Express)"]
  direction TB
  S1["Marketing Dashboard :3001"]
  S2["Weather App :3002"]
  S3["Task Manager :3003"]
end

%% ── UI RESOURCES ──
subgraph UIRES["Bundled UI Resources (single-file HTML)"]
  direction TB
  R1[Dashboard + Charts]
  R2[Weather + Map + Charts]
  R3[Kanban Board]
end

%% ── EXTERNAL ──
subgraph EXT["External Services"]
  direction TB
  E1[OpenAI API]
  E2[Open-Meteo API]
  E3[SQLite DB + Prisma]
end

%% ── FLOWS ──
U --> H1
H1 --> H2
H1 --> H3
H3 --> I1
I1 -.fallback.-> I2
I1 --> I3
I2 --> I3
I1 <--> E1

I3 --> M1
M1 --> F1
M2 --> F2
F2 --> F3
F2 --> F4
F1 --> M3
M3 --> T1
T1 --> T2
T2 --> T3
T3 --> T4
T4 --> P1
T4 --> P2
P1 --> G2
P2 --> G3
P3 --- G4
P4 --- G2
G2 --> G1
G3 --> G1
G1 --> S1
G1 --> S2
G1 --> S3

S1 --> E3
S2 --> E2
S1 -.bundles.-> R1
S2 -.bundles.-> R2
S3 -.bundles.-> R3

S1 -.tool result.-> T3
S2 -.tool result.-> T3
S3 -.tool result.-> T3
T3 -.response.-> M1
M1 --> H4
H4 --> H3

R1 -.HTML.-> F4
R2 -.HTML.-> F4
R3 -.HTML.-> F4
F4 --> H5
H5 <-.postMessage.-> F3

classDef user fill:#fef3c7,stroke:#d97706,stroke-width:2px,color:#000
classDef host fill:#dbeafe,stroke:#2563eb,stroke-width:2px,color:#000
classDef intel fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#000
classDef fw fill:#fef9c3,stroke:#a16207,stroke-width:3px,color:#000
classDef mcp fill:#d1fae5,stroke:#059669,stroke-width:2px,color:#000
classDef trans fill:#fce7f3,stroke:#db2777,stroke-width:2px,color:#000
classDef proto fill:#fde68a,stroke:#b45309,stroke-width:2px,color:#000
classDef srv fill:#fed7aa,stroke:#ea580c,stroke-width:2px,color:#000
classDef ui fill:#ffe4e6,stroke:#be123c,stroke-width:2px,color:#000
classDef ext fill:#e0e7ff,stroke:#4338ca,stroke-width:2px,color:#000

class U user
class H1,H2,H3,H4,H5 host
class I1,I2,I3 intel
class F1,F2,F3,F4,G1,G2,G3,G4 fw
class M1,M2,M3 mcp
class T1,T2,T3,T4 trans
class P1,P2,P3,P4 proto
class S1,S2,S3 srv
class R1,R2,R3 ui
class E1,E2,E3 ext
```

## MCP App Framework — What It Provides

### Host-side — `@modelcontextprotocol/ext-apps/app-bridge`
| API | Purpose |
|---|---|
| `AppBridge` | Routes JSON-RPC between host and iframe; proxies MCP calls from App View |
| `PostMessageTransport` | `window.postMessage`-based transport to the sandboxed iframe |
| UI Resource Loader | Fetches `ui://...` resources via `resources/read` |

### Server-side — `@modelcontextprotocol/ext-apps/server`
| API | Purpose |
|---|---|
| `registerAppTool()` | Registers a tool with `_meta.ui.resourceUri` pointing to its UI |
| `registerAppResource()` | Registers a UI HTML bundle (mime `text/html+skybridge`) |
| `RESOURCE_MIME_TYPE` | Constant `text/html+skybridge` — signals "MCP App View" |

### Protocol primitives used
- `tools/list`, `tools/call` — standard MCP tool invocation
- `resources/list`, `resources/read` — fetch bundled UI HTML
- `_meta.ui.resourceUri` — tool → UI linkage (MCP App spec)
- `text/html+skybridge` mime — marks a resource as an interactive App View

## End-to-End Flow — Example

**User:** *"show Cary temp in degrees"*

1. `ChatApp` captures the message; `LLM Classifier` calls OpenAI.
2. LLM returns `{ tool: "get-weather", args: { city: "Cary", unit: "C" } }`.
3. `Args Normalizer` verifies unit (safety net for "degrees"/"celsius").
4. `McpClient` → `StreamableHTTP` → `tools/call` on weather server.
5. `registerAppTool` handler calls `getWeatherData(city, unit)` → Open-Meteo with `temperature_unit=celsius`.
6. Tool response includes text + `_meta.ui.resourceUri`.
7. `AppBridgeManager` does `resources/read` on that URI → gets bundled HTML.
8. Iframe mounted with `srcdoc=html`; `AppBridge` + `PostMessageTransport` connect.
9. App View renders with °C toggle preset via `defaultUnit` payload.

## Key Files

| Layer | Component | File |
|---|---|---|
| Host | Chat UI | `host/src/components/ChatApp.tsx` |
| Host | MCP Client | `host/src/services/mcpClient.ts` |
| Host | App Bridge | `host/src/services/appBridgeManager.ts` |
| Host | LLM Classifier | `host/src/services/llmClassifier.ts` |
| Server | Marketing | `servers/marketing-dashboard/server.ts` |
| Server | Weather | `servers/weather-app/server.ts` |
| Server | Tasks | `servers/task-manager/server.ts` |
| Framework | MCP SDK | `@modelcontextprotocol/sdk` |
| Framework | App Extension | `@modelcontextprotocol/ext-apps` |
