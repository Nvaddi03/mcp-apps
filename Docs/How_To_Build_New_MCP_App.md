# 🛠️ How to Build a New MCP App with UI

> Copy the prompt template below and paste it into Copilot/Claude/ChatGPT. Fill in the `[PLACEHOLDERS]` with your specific requirements.

---

## 📋 The Prompt Template

```
I want to build an MCP (Model Context Protocol) App with an interactive UI view. I have an existing working reference project that follows this exact architecture. Build the new app the SAME way.

## Reference Architecture (MUST follow this pattern exactly)

The app has 3 parts:
1. **MCP Server** (Express + StreamableHTTPServerTransport) — exposes tools via JSON-RPC over HTTP
2. **Interactive View** (React + Vite, bundled into a single HTML file) — renders inside an iframe in the host chat
3. **Host Integration** — the chat host calls tools and displays the view

### File Structure (create these files):
```
servers/[APP_NAME]/
├── package.json          # Dependencies
├── main.ts               # Express HTTP server (port [PORT])
├── server.ts              # MCP server with tool definitions + handlers
├── data.ts                # Data fetching / business logic
├── mcp-app.html           # HTML shell for the view
├── vite.config.ts         # Vite config with singlefile plugin
├── tsconfig.json          # TypeScript config for view
├── tsconfig.server.json   # TypeScript config for server (outDir: ./dist-server)
└── src/
    └── mcp-app.tsx        # React interactive view
```

### Key Technical Details:

**package.json dependencies:**
- `@modelcontextprotocol/sdk` (^1.12.1)
- `@modelcontextprotocol/ext-apps` (^1.1.2)
- `express`, `cors`
- `react`, `react-dom`
- `vite`, `vite-plugin-singlefile`
- Any app-specific libs (e.g., chart.js, leaflet)

**main.ts pattern:**
```typescript
import express from "express";
import cors from "cors";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMyServer } from "./server.js";

const PORT = [PORT_NUMBER];
const app = express();
app.use(cors());
app.use(express.json());

app.post("/mcp", async (req, res) => {
  const server = createMyServer();  // new server per request (stateless)
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
  res.on("close", () => { transport.close(); server.close(); });
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}/mcp`));
```

**server.ts pattern:**
```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { readFileSync } from "fs";
import { resolve } from "path";
import { z } from "zod";

export function createMyServer() {
  const server = new McpServer({ name: "my-app", version: "1.0.0" });
  const viewHtml = readFileSync(resolve(__dirname, "..", "dist", "mcp-app.html"), "utf-8");

  server.tool("tool-name", "Description", { param: z.string() }, async ({ param }) => {
    const data = await getMyData(param);  // call data.ts
    return {
      content: [{ type: "text", text: JSON.stringify(data) }],
      _meta: { appUrl: `data:text/html;base64,${Buffer.from(viewHtml).toString("base64")}` },
    };
  });

  return server;
}
```
Key: the `_meta.appUrl` sends the HTML view as base64. The `content[0].text` sends the JSON data that the view will receive.

**src/mcp-app.tsx pattern:**
```typescript
import { App } from "@modelcontextprotocol/ext-apps";

const app = new App({ name: "MyApp", version: "1.0.0" }, {});
app.ontoolresult = (result) => {
  const tc = result.content?.find((c) => c.type === "text");
  if (tc && "text" in tc) {
    const data = JSON.parse(tc.text);
    // render your UI with this data
  }
};
app.connect();
```
The view receives data via `app.ontoolresult` (called automatically when the tool returns).
The view can call back to the server via `app.callServerTool({ name: "tool-name", arguments: {...} })`.

**vite.config.ts:**
```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: {
    rollupOptions: { input: process.env.INPUT || "mcp-app.html" },
  },
});
```

**tsconfig.server.json (IMPORTANT — separate outDir):**
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist-server",
    "rootDir": ".",
    "strict": true,
    "esModuleInterop": true,
    "declaration": true
  },
  "include": ["main.ts", "server.ts", "data.ts"],
  "exclude": ["src"]
}
```
Must use `outDir: "./dist-server"` (NOT `./dist`) to avoid conflicting with Vite's output.

**Build & Run:**
```bash
# Build the view (React → single HTML)
INPUT=mcp-app.html npx vite build

# Compile the server (TypeScript → JS)
npx tsc -p tsconfig.server.json

# Run
node dist-server/main.js
```

### Host Integration (ChatApp.tsx):
Add an intent rule in the host's ChatApp.tsx:
```typescript
if (lowerText.includes("[keyword]")) {
  const m = findTool("[tool-name]");
  if (m) { matched = true; await invokeTool(m.server, m.tool, { param: extractedValue }, text); }
}
```

---

## NOW BUILD MY APP:

**App Name:** [YOUR APP NAME]
**Port:** [PORT NUMBER]
**Description:** [WHAT THE APP DOES]

**Tools I need:**
1. `[tool-name-1]` — [description] — params: [list params]
2. `[tool-name-2]` — [description] — params: [list params]

**Data Source:** [API / database / mock data — describe where data comes from]

**View should show:** [Describe what the UI should look like — cards, charts, tables, maps, etc.]

**Example queries users will type:**
- "[example query 1]"
- "[example query 2]"
```

---

## 📝 Example: Filled-In Prompt for a Stock Tracker App

```
[paste the template above, then fill in:]

## NOW BUILD MY APP:

**App Name:** stock-tracker
**Port:** 3004
**Description:** Real-time stock price tracker using the free Alpha Vantage API

**Tools I need:**
1. `get-stock-price` — Get current price, change, volume for a stock ticker — params: { ticker: string }
2. `get-stock-history` — Get 30-day price history for charting — params: { ticker: string }

**Data Source:** Alpha Vantage free API (https://www.alphavantage.co/query)

**View should show:**
- Big price display with green/red change indicator
- 30-day line chart of closing prices
- Key stats: Open, High, Low, Volume, Market Cap
- Company name and ticker badge

**Example queries users will type:**
- "What's Apple stock price?"
- "Show me TSLA stock"
- "How is MSFT doing?"
```

---

## ⚡ Quick Checklist After Building

- [ ] `package.json` created with all dependencies
- [ ] `npm install` runs without errors
- [ ] `data.ts` fetches/returns data correctly
- [ ] `server.ts` registers tools with `_meta.appUrl` returning the HTML view
- [ ] `main.ts` sets up Express with `/mcp` POST endpoint
- [ ] `mcp-app.tsx` uses `App` from `ext-apps`, handles `ontoolresult`
- [ ] `tsconfig.server.json` has `outDir: "./dist-server"`
- [ ] `server.ts` reads HTML from `resolve(__dirname, "..", "dist", "mcp-app.html")`
- [ ] `INPUT=mcp-app.html npx vite build` → produces `dist/mcp-app.html`
- [ ] `npx tsc -p tsconfig.server.json` → produces `dist-server/*.js`
- [ ] `node dist-server/main.js` → server starts on the correct port
- [ ] Add intent rule in host's `ChatApp.tsx`
- [ ] Rebuild host: `cd host && npx vite build`
- [ ] Test end-to-end: type a query → see the interactive view in chat
