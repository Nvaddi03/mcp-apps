# Technical Components — How It All Wires Together

> Companion to [`How_MCP_App_Works.md`](./How_MCP_App_Works.md). This doc drops into the **code**: what libraries we use, what AppBridge does, how the host, server, and sandboxed iframe talk to each other programmatically.

---

## 📦 Libraries & Frameworks We Use

| Concern | Library | Version | Where |
|---|---|---|---|
| **MCP core protocol** | `@modelcontextprotocol/sdk` | ^1.12.1 | host + all servers |
| **MCP Apps extension** (UI resources + AppBridge) | `@modelcontextprotocol/ext-apps` | ^1.1.2 | host + all servers |
| **Schema validation** | `zod` | ^3.24.1 | server tool inputs |
| **HTTP transport** | `express` + `cors` | — | servers (port 3001/3002/3003) |
| **DB (Marketing)** | `better-sqlite3` + Prisma (seed) | ^11.7.0 | `servers/marketing-dashboard/db.ts` |
| **Host UI** | React 18 + Vite | ^18.3.1 / ^6.3.1 | `host/` |
| **App UI bundling** | `vite-plugin-singlefile` | ^2.0.3 | servers (inlines JS/CSS into one HTML file) |
| **Charts inside apps** | `chart.js` + `react-chartjs-2` | ^4.4.8 | server `src/mcp-app.tsx` |
| **LLM** | OpenAI `gpt-4o-mini` (REST) | — | `host/src/services/llmClassifier.ts` |

> 🧭 **Two packages, two roles:**
> - `@modelcontextprotocol/sdk` → vanilla MCP (tools, resources, prompts).
> - `@modelcontextprotocol/ext-apps` → **MCP Apps** spec extension: bundles UI alongside tool results and provides `AppBridge` + `PostMessageTransport` for iframe↔host RPC.

---

## 🏗️ The Three Runtime Processes

```
┌──────────────────────────┐     HTTP / JSON-RPC      ┌────────────────────────────┐
│  HOST  (Vite dev, 5173)  │ ──────────────────────▶  │  Marketing MCP Server      │
│  - React Chat UI         │   POST /mcp              │  (Node + Express, 3001)    │
│  - LLM Classifier        │ ◀──────────────────────  │  - registerAppTool(...)    │
│  - McpClient             │                          │  - registerAppResource(..) │
│  - AppBridge (per iframe)│                          │  - SQLite (better-sqlite3) │
└──────────────────────────┘                          └────────────────────────────┘
        │  postMessage (JSON-RPC over MessageChannel-like)
        ▼
┌──────────────────────────┐
│  Sandboxed <iframe>      │
│  - srcdoc = bundled HTML │
│  - React + Chart.js      │
│  - App() from ext-apps   │
└──────────────────────────┘
```

Three separate JS contexts, **three layers of JSON-RPC**:
1. **Browser Host ↔ Server** — JSON-RPC over **StreamableHTTP** (POST `/mcp`)
2. **Host (parent window) ↔ iframe** — JSON-RPC over **postMessage** (via `PostMessageTransport`)
3. **iframe App ↔ Server** (optional drill-down calls) — routed **back through the host** via AppBridge's `callServerTool` → host's `McpClient` → server.

---

## 🛠️ Server Side — How a Tool is Declared

File: `servers/marketing-dashboard/server.ts`

```ts
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE }
  from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const server = new McpServer({ name: "Campaign Manager", version: "2.0.0" });
const kpiResourceUri = "ui://get-marketing-kpis/mcp-app.html";

// 1️⃣ Declare the tool, its zod input schema, and link to a UI resource
registerAppTool(server, "get-marketing-kpis", {
  title: "Marketing KPIs Dashboard",
  description: "Interactive dashboard with CAC, ROI, Spend, Conversion Rate...",
  inputSchema: {
    period: z.enum(["today","last_week","last_month","last_quarter"]).default("last_month"),
    channel: z.string().optional(),
    chartType: z.enum(["auto","line","bar","pie","doughnut","radar","polar"]).default("auto"),
  },
  _meta: { ui: { resourceUri: kpiResourceUri } },  // 👈 MCP Apps extension
}, async (args) => {
  const data = getMarketingData(args.period, args.channel);
  return { content: [{ type: "text", text: JSON.stringify({ ...data, chartType: args.chartType }) }] };
});

// 2️⃣ Register the UI bundle as a resource (single-file HTML)
registerAppResource(server, kpiResourceUri, kpiResourceUri,
  { mimeType: RESOURCE_MIME_TYPE /* "text/html+skybridge" */ },
  async () => ({
    contents: [{
      uri: kpiResourceUri,
      mimeType: RESOURCE_MIME_TYPE,
      text: await fs.readFile(path.join(DIST_DIR, "mcp-app.html"), "utf-8"),
    }],
  })
);
```

**Key idea:** `_meta.ui.resourceUri` is the **contract** between tool result and UI. Any MCP Apps-aware host sees that meta and knows *"this result has an accompanying UI — go fetch it."*

### The HTTP bootstrap

File: `servers/marketing-dashboard/main.ts`

```ts
import { StreamableHTTPServerTransport }
  from "@modelcontextprotocol/sdk/server/streamableHttp.js";

app.post("/mcp", async (req, res) => {
  const mcpServer = createServer();               // fresh server per request (stateless)
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await mcpServer.connect(transport);
  await transport.handleRequest(req, res, req.body);
  res.on("close", () => { transport.close(); mcpServer.close(); });
});
```

We also support `--stdio` mode (Claude Desktop, VS Code MCP) via `StdioServerTransport`. Same server, two transports — that's the MCP SDK design.

---

## 🔌 Host Side — The Lightweight MCP Client

File: `host/src/services/mcpClient.ts`

Why a custom client instead of the SDK client? Our host runs in the **browser**, which doesn't ship with the SDK's Node-specific transport code. So we wrote a **~80-line JSON-RPC-over-fetch** client that speaks StreamableHTTP directly.

```ts
class McpClient {
  async rpc(method, params) {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { "Content-Type": "application/json",
                 "Accept": "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++this.requestId, method, params }),
    });
    // Handle either JSON or SSE response (StreamableHTTP supports both)
    ...
  }
  initialize()     { return this.rpc("initialize", { protocolVersion: "2025-03-26", ... }); }
  listTools()      { return this.rpc("tools/list"); }
  callTool(n, a)   { return this.rpc("tools/call", { name: n, arguments: a }); }
  readResource(u)  { return this.rpc("resources/read", { uri: u }); }
}
```

**Handshake sequence on app load:**
```
for each configured server (marketing=3001, weather=3002, tasks=3003):
  1. POST /mcp { method: "initialize", protocolVersion: "2025-03-26", ... }
  2. POST /mcp { method: "notifications/initialized" }
  3. POST /mcp { method: "tools/list" }        → collect tools
  4. build the LLM's system prompt from tool descriptions
```

All three servers are contacted in parallel at startup. The union of their tools becomes the LLM's action vocabulary.

---

## 🌉 AppBridge — What It Actually Does

`AppBridge` is the star of the show. It lives in `@modelcontextprotocol/ext-apps/app-bridge` and handles the **host↔iframe JSON-RPC conversation** with four responsibilities:

| Responsibility | Method / Event | Direction |
|---|---|---|
| **1. Deliver tool input** | `bridge.sendToolInput({ arguments })` | Host → iframe |
| **2. Deliver tool result** | `bridge.sendToolResult(result)` | Host → iframe |
| **3. Let iframe call more tools** | `bridge.oncalltool = async ({name, arguments}) => …` | iframe → Host → Server |
| **4. Let iframe open external links** | `bridge.onopenlink = async ({url}) => …` | iframe → Host |
| **5. Auto-resize iframe** | `bridge.onsizechange = ({height}) => …` | iframe → Host |

### Our Host's AppBridge wiring

File: `host/src/services/appBridgeManager.ts`

```ts
import { AppBridge, PostMessageTransport }
  from "@modelcontextprotocol/ext-apps/app-bridge";

export function createAppInstance(html, client, toolName, serverId, container, toolArgs, toolResult) {
  // 1️⃣ Build a sandboxed iframe and inject the HTML bundle
  const iframe = document.createElement("iframe");
  iframe.sandbox.add("allow-scripts");         // no storage, no top-nav, no forms
  iframe.srcdoc = html;                        // inline HTML — no cross-origin fetch
  container.appendChild(iframe);

  // 2️⃣ Create AppBridge — null because we DON'T pass an SDK Client;
  //    we route everything through our own browser McpClient.
  const bridge = new AppBridge(
    null,
    { name: "MCP Apps Chat", version: "1.0.0" },
    { openLinks: {}, serverTools: {} }          // capabilities advertised to the View
  );

  // 3️⃣ When the iframe (View) asks to call a tool, forward to our McpClient
  bridge.oncalltool = async ({ name, arguments: args }) =>
    await client.callTool(name, args);

  // 4️⃣ Handle openLink from inside the iframe
  bridge.onopenlink = async ({ url }) => {
    window.open(url, "_blank", "noopener,noreferrer"); return {};
  };

  // 5️⃣ As soon as the View says it's ready, push the initial payload
  bridge.oninitialized = () => {
    bridge.sendToolInput({ arguments: toolArgs });
    bridge.sendToolResult(toolResult);
  };

  // 6️⃣ Auto-resize to the View's reported height
  bridge.onsizechange = ({ height }) => {
    if (height) iframe.style.height = `${Math.min(height, 900)}px`;
  };

  // 7️⃣ After the iframe loads its HTML, open the postMessage channel
  iframe.addEventListener("load", () => {
    const transport = new PostMessageTransport(iframe.contentWindow!, iframe.contentWindow!);
    bridge.connect(transport);
  });

  return { bridge, iframe, destroy: () => iframe.remove() };
}
```

### Inside the iframe — the `App` class

File: `servers/marketing-dashboard/src/mcp-app.tsx`

```tsx
import { App } from "@modelcontextprotocol/ext-apps";

const app = new App({ name: "Marketing Dashboard", version: "2.0.0" });

function Dashboard() {
  const [payload, setPayload] = useState(null);

  useEffect(() => {
    // App() auto-connects via the window's postMessage to the parent (host)
    app.onToolResult((result) => {
      const data = JSON.parse(result.content[0].text);
      setPayload(data);
    });
    app.onToolInput(({ arguments: args }) => {
      console.log("Received args from host:", args);
    });
  }, []);

  // Drill-down: ask the host to call another tool on our server
  const loadChannelDetail = async (channel) => {
    const res = await app.callTool("get-channel-performance", { channel, period: "last_month" });
    // res is the same shape as the original tool result
  };

  // Report our rendered size back to the host so the iframe auto-resizes
  useEffect(() => { app.setSize({ height: document.body.scrollHeight }); });

  return <KPIDashboard data={payload} onChannelClick={loadChannelDetail} />;
}
```

> **Symmetry:** the View uses the **same JSON-RPC protocol** as the host, just over `postMessage` instead of HTTP. `app.callTool(...)` inside the iframe → `bridge.oncalltool` in host → `McpClient.callTool` over HTTP → server handler. A 3-hop round trip, all typed.

---

## 🔄 End-to-End Sequence (Programmatic View)

```mermaid
sequenceDiagram
    autonumber
    participant ChatApp as ChatApp.tsx
    participant LLM as llmClassifier.ts
    participant Client as McpClient<br/>(fetch)
    participant Server as Express /mcp
    participant MCP as McpServer<br/>(SDK)
    participant Bridge as AppBridge<br/>(host)
    participant PM as PostMessage<br/>Transport
    participant View as App (iframe)

    ChatApp->>LLM: classify(userText, tools)
    LLM-->>ChatApp: { tool, args }
    ChatApp->>Client: callTool("get-marketing-kpis", args)
    Client->>Server: POST /mcp tools/call
    Server->>MCP: dispatch to registered handler
    MCP-->>Server: { content, _meta.ui.resourceUri }
    Server-->>Client: JSON-RPC response
    Client-->>ChatApp: result

    ChatApp->>Client: readResource(resourceUri)
    Client->>Server: POST /mcp resources/read
    Server-->>Client: HTML bundle
    Client-->>ChatApp: html

    ChatApp->>Bridge: createAppInstance(html, args, result)
    Bridge->>PM: connect(iframe.contentWindow)
    PM->>View: initialize (JSON-RPC)
    View-->>PM: initialized
    PM-->>Bridge: oninitialized
    Bridge->>View: sendToolInput(args)
    Bridge->>View: sendToolResult(result)
    View->>View: render React + Chart.js

    Note over View,Server: Later — drill-down
    View->>Bridge: app.callTool("get-channel-performance", ...)
    Bridge->>Client: oncalltool → client.callTool
    Client->>Server: POST /mcp tools/call
    Server-->>Client: result
    Client-->>Bridge: result
    Bridge-->>View: response
```

---

## 🧱 Wire Formats — What's Actually on the Wire

### 1. `tools/call` request (host → server)
```json
POST http://localhost:3001/mcp
Content-Type: application/json
Accept: application/json, text/event-stream

{
  "jsonrpc": "2.0", "id": 3, "method": "tools/call",
  "params": {
    "name": "get-marketing-kpis",
    "arguments": { "period": "last_month", "chartType": "bar" }
  }
}
```

### 2. Tool result (server → host)
```json
{
  "jsonrpc": "2.0", "id": 3,
  "result": {
    "content": [{ "type": "text", "text": "{\"totalSpend\":125000,...}" }],
    "_meta": { "ui": { "resourceUri": "ui://get-marketing-kpis/mcp-app.html" } }
  }
}
```

### 3. `resources/read` response (UI bundle)
```json
{
  "result": {
    "contents": [{
      "uri": "ui://get-marketing-kpis/mcp-app.html",
      "mimeType": "text/html+skybridge",
      "text": "<!DOCTYPE html><html>…inlined React bundle…</html>"
    }]
  }
}
```

### 4. postMessage frame (host → iframe)
```json
{
  "jsonrpc": "2.0", "id": 1, "method": "tool/result",
  "params": {
    "content": [{ "type": "text", "text": "{\"totalSpend\":125000,...}" }],
    "_meta": { "ui": { "resourceUri": "..." } }
  }
}
```

All four hops are **plain JSON-RPC 2.0** — same envelope, different transport.

---

## 🔒 Security Model

| Boundary | Protection |
|---|---|
| **iframe sandbox** | `sandbox="allow-scripts"` only — no cookies, no storage, no top-nav, no form submissions |
| **HTML delivery** | `srcdoc` (inline) — no separate origin, no external script loading possible |
| **MIME type** | `text/html+skybridge` — signals *"this is an MCP App, not arbitrary HTML"* |
| **Tool calls from View** | Must go through AppBridge → host vet → McpClient (host controls the allowlist) |
| **External links** | View cannot `window.open` directly; must request via `bridge.onopenlink` |
| **Server isolation** | Each server is a separate Node process on its own port — no shared memory |
| **Protocol version** | Host sends `protocolVersion: "2025-03-26"` on init; server can reject mismatched clients |

---

## 🧩 Why We Built It This Way

| Decision | Why |
|---|---|
| **Custom browser McpClient** (not SDK client) | SDK client bundles Node transports; we stay lean in the browser (~80 LOC) |
| **Stateless per-request servers** | Simple horizontal scaling; no session bookkeeping |
| **Single-file HTML bundles** (`vite-plugin-singlefile`) | One `resources/read` call delivers the full UI — no asset-loading dance |
| **`srcdoc` + sandbox** (no separate origin) | Zero-config, strong isolation, no CORS gymnastics |
| **AppBridge with `null` SDK client** | Host routes tool calls through its own McpClient instead of a second SDK stack |
| **Zod input schemas** | Auto-generates JSON Schema for `tools/list` — LLM gets well-typed parameters for free |
| **StreamableHTTP over stdio** (default) | Works in the browser; stdio still available for Claude Desktop / IDEs via `--stdio` flag |

---

## 🧭 Map of Files Worth Knowing

| File | What's in it |
|---|---|
| `host/src/components/ChatApp.tsx` | Chat UI, orchestrator of LLM → MCP → AppBridge flow |
| `host/src/services/llmClassifier.ts` | GPT-4o-mini call + prompt building + args normalization |
| `host/src/services/mcpClient.ts` | Browser-side JSON-RPC-over-fetch client |
| `host/src/services/appBridgeManager.ts` | iframe creation + AppBridge wiring |
| `servers/marketing-dashboard/main.ts` | Express bootstrap, HTTP vs stdio transport selection |
| `servers/marketing-dashboard/server.ts` | All 13 tool registrations + UI resource registration |
| `servers/marketing-dashboard/db.ts` | SQLite queries (business logic layer) |
| `servers/marketing-dashboard/src/mcp-app.tsx` | The React dashboard that renders inside the iframe |
| `servers/marketing-dashboard/vite.config.ts` | Uses `vite-plugin-singlefile` to inline everything |

---

## 📖 Spec References

- **MCP core spec**: https://modelcontextprotocol.io/specification/2025-03-26
- **MCP Apps extension (ext-apps)**: https://github.com/modelcontextprotocol/ext-apps
- **JSON-RPC 2.0**: https://www.jsonrpc.org/specification
- **StreamableHTTP transport**: part of MCP SDK ^1.12 — SSE + JSON responses over one HTTP endpoint

---

**Bottom line for engineers:**
> MCP SDK gives us a **protocol-compliant server** with one `McpServer` class and a transport of choice. The `ext-apps` package adds a thin layer: `registerAppTool` attaches `_meta.ui.resourceUri` to tool results, `registerAppResource` serves the HTML bundle, and `AppBridge` + `PostMessageTransport` wire up the iframe. Host-side, a ~80-line custom `McpClient` plus ~100-line `AppBridgeManager` is enough to render any MCP App — past, present, or future.
