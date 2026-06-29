# 🚀 MCP Apps Platform

A chat-based platform with interactive **MCP (Model Context Protocol) App** support. Users interact with a chatbot, click **"+"** to add MCP Apps, and get rich interactive responses — charts, Kanban boards, weather maps — all rendered inside the chat.

---

## 📁 Project Structure

```
MCPApps/
├── package.json                 # Root scripts (install, build, dev)
├── .env                         # Environment config (ports)
├── README.md                    # ← You are here
├── host/                        # Chat Host UI (React + Vite)
│   └── src/
│       ├── components/ChatApp.tsx   # Main chat interface
│       └── services/
│           ├── mcpClient.ts         # JSON-RPC client for MCP servers
│           └── appBridgeManager.ts  # AppBridge + iframe manager
└── servers/
    ├── marketing-dashboard/     # 📊 Marketing KPI Dashboard
    │   ├── server.ts            #    MCP tools: get-marketing-kpis, get-ad-performance
    │   ├── main.ts              #    Express server (port 3001)
    │   ├── data.ts              #    Mock marketing data
    │   └── src/mcp-app.tsx      #    Interactive view (Chart.js)
    ├── weather-app/             # 🌤️ Weather App
    │   ├── server.ts            #    MCP tools: get-weather, get-hourly-detail
    │   ├── main.ts              #    Express server (port 3002)
    │   ├── data.ts              #    Mock weather data (5 cities)
    │   └── src/mcp-app.tsx      #    Interactive view (Leaflet.js maps)
    └── task-manager/            # 📋 Task Manager
        ├── server.ts            #    MCP tools: get-tasks, add-task, update-task-status
        ├── main.ts              #    Express server (port 3003)
        ├── data.ts              #    Mock project/task data
        └── src/mcp-app.tsx      #    Interactive view (Kanban board)
```

---

## ⚡ Quick Start

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9

### 1. Install all dependencies

```bash
npm run install:all
```

This installs packages for the root, all three MCP servers, and the chat host.

### 2. Build all server views

```bash
npm run build:servers
```

This compiles TypeScript and bundles each server's interactive view into a single HTML file using Vite.

### 3. Start everything

```bash
npm run dev
```

This starts **all three MCP servers** and the **chat host** concurrently:

| Service              | URL                          | Port |
| :------------------- | :--------------------------- | :--- |
| Chat Host (UI)       | http://localhost:5173         | 5173 |
| Marketing Dashboard  | http://localhost:3001/mcp     | 3001 |
| Weather App          | http://localhost:3002/mcp     | 3002 |
| Task Manager         | http://localhost:3003/mcp     | 3003 |

### 4. Open the Chat Host

Open **http://localhost:5173** in your browser. You'll see the chat interface.

---

## 🎮 How to Use

1. **Click the `+` button** next to the message input to see available MCP Apps.
2. **Select an app** (e.g., "Marketing Dashboard").
3. The app connects and appears in the sidebar under **Connected Apps**.
4. **Type a message** like:
   - `"Show me marketing KPIs"` → opens the Marketing Dashboard with charts
   - `"What's the weather in Tokyo?"` → opens the Weather App with forecast & map
   - `"Show my tasks"` → opens the Task Manager Kanban board
5. **Interactive views** appear inline in the chat — click buttons, change periods, drag tasks.

---

## 🛠️ Available Scripts

Run these from the **project root**:

| Script | Description |
| :----- | :---------- |
| `npm run install:all` | Install dependencies for all packages |
| `npm run build:servers` | Build all three MCP server views |
| `npm run dev` | **Start everything** (servers + host) |
| `npm run start:servers` | Start only the MCP servers |
| `npm run start:host` | Start only the chat host |
| `npm run start:marketing` | Start only Marketing Dashboard server |
| `npm run start:weather` | Start only Weather App server |
| `npm run start:tasks` | Start only Task Manager server |
| `npm run build:marketing` | Build only Marketing Dashboard |
| `npm run build:weather` | Build only Weather App |
| `npm run build:tasks` | Build only Task Manager |

---

## 🔌 Individual Server Start

You can also start servers individually for development:

```bash
# Marketing Dashboard only
cd servers/marketing-dashboard && npm start
# → http://localhost:3001/mcp

# Weather App only
cd servers/weather-app && npm start
# → http://localhost:3002/mcp

# Task Manager only
cd servers/task-manager && npm start
# → http://localhost:3003/mcp

# Chat Host only
cd host && npm run dev
# → http://localhost:5173
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────┐
│                   Chat Host (React)                 │
│                 http://localhost:5173                │
│                                                     │
│  ┌─────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │ Sidebar │  │  Message Area │  │  Input + Menu │  │
│  │ (Apps)  │  │  (+ iframes) │  │  (+ button)   │  │
│  └─────────┘  └──────┬───────┘  └───────────────┘  │
│                       │                             │
│           ┌───────────┴────────────┐                │
│           │     AppBridge          │                │
│           │  (PostMessageTransport)│                │
│           └───────────┬────────────┘                │
└───────────────────────┼─────────────────────────────┘
                        │ JSON-RPC over postMessage
              ┌─────────┼─────────┐
              │         │         │
     ┌────────▼──┐ ┌────▼─────┐ ┌▼──────────┐
     │ Marketing │ │ Weather  │ │   Task     │
     │ Dashboard │ │   App    │ │  Manager   │
     │  :3001    │ │  :3002   │ │  :3003     │
     └───────────┘ └──────────┘ └────────────┘
        MCP Servers (Streamable HTTP Transport)
```

### How it works:

1. **Chat Host** connects to MCP servers via JSON-RPC over HTTP (`McpClient`)
2. Host discovers **tools** (with `_meta.ui.resourceUri` indicating a UI view)
3. When a tool with UI is invoked, the host fetches the **HTML resource** and renders it in a sandboxed **iframe**
4. The iframe communicates with the host via **AppBridge** (JSON-RPC over `postMessage`)
5. The view can call **server tools** back through the bridge for interactivity (drill-downs, filters, etc.)

---

## 🧩 Tech Stack

| Component | Technology |
| :-------- | :--------- |
| Chat Host | React 18, Vite, TypeScript |
| MCP SDK | `@modelcontextprotocol/sdk` ^1.12.1 |
| MCP Apps SDK | `@modelcontextprotocol/ext-apps` ^1.1.2 |
| Charts | Chart.js + react-chartjs-2 |
| Maps | Leaflet.js |
| View Bundling | Vite + vite-plugin-singlefile |
| Server Transport | StreamableHTTPServerTransport (stateless) |
| App ↔ Host Comm | AppBridge + PostMessageTransport |

---

## 🐛 Troubleshooting

### Port already in use

```bash
# Kill processes on specific ports
lsof -ti:3001,3002,3003,5173 | xargs kill -9
```

### Server not connecting (406 error)

Make sure the MCP client sends the required `Accept` header:
```
Accept: application/json, text/event-stream
```

### View not loading in iframe

Run `npm run build:servers` to rebuild the view HTML files. The servers serve the built `dist/mcp-app.html`.

### Health check

Each server has a health endpoint:
```bash
curl http://localhost:3001/health
curl http://localhost:3002/health
curl http://localhost:3003/health
```

---

## 📄 License

Private — Internal use only.
