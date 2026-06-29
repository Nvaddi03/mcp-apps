# How to Launch the MCP Chat Platform

> Quick-start guide for running the host UI and all three MCP App servers locally. Use this for demos and day-to-day development.

---

## 🗺️ What You'll Be Running

| Component | Port | URL | Purpose |
|---|---:|---|---|
| **Host (Chat UI)** | 5173 | http://localhost:5173 | The chat app you open in the browser |
| **Marketing Dashboard** server | 3001 | http://localhost:3001/mcp | KPIs, campaigns, budgets (12 tools, SQLite) |
| **Weather App** server | 3002 | http://localhost:3002/mcp | Forecasts via Open-Meteo (2 tools) |
| **Task Manager** server | 3003 | http://localhost:3003/mcp | Kanban tasks (10 tools) |

All servers expose `/health` for a quick liveness check, and `/mcp` for JSON-RPC.

---

## ✅ Prerequisites

- **Node.js 20+** (check with `node -v`)
- **npm 10+** (ships with Node 20)
- **macOS / Linux / WSL** (Windows native works but paths assume POSIX)
- An **OpenAI API key** for the LLM intent classifier (optional — there is a rule-based fallback, but the demo flows assume the LLM)

---

## 🔑 One-Time Setup

From the project root (`/MCPApps`):

```bash
# 1. Install all dependencies (root + 3 servers + host)
npm run install:all

# 2. Configure the host's OpenAI key (for LLM-driven tool routing)
echo 'VITE_OPENAI_API_KEY=sk-...your key...' > host/.env.local

# 3. (Marketing only) Make sure the SQLite DB is seeded
ls database/marketing.db   # should exist; if not, see "Database" below
```

> 🔒 The `.env.local` file is git-ignored. The key is read by Vite at dev time and bundled only into the host (never the servers).

---

## 🚀 Start Everything (the normal way)

From the project root:

```bash
npm run dev
```

This uses `concurrently` to start, in parallel:

- All 3 MCP servers (each with `tsx watch` for hot-reload + `vite build --watch` to keep the in-iframe React UI bundle fresh)
- The host Vite dev server on port 5173

When you see all four "ready" lines, open **http://localhost:5173**.

### Verify everything is up

```bash
curl -s http://localhost:3001/health
curl -s http://localhost:3002/health
curl -s http://localhost:3003/health
# each should return: {"status":"ok","server":"...","port":300X}
```

If a port is busy:

```bash
lsof -ti :3001 | xargs kill -9   # repeat for 3002, 3003, 5173
```

---

## 🧩 Start Components Individually (debugging)

Sometimes you only want one piece running.

### Just the servers (no host UI)
```bash
npm run start:servers
```

### One specific server
```bash
npm run start:marketing   # port 3001
npm run start:weather     # port 3002
npm run start:tasks       # port 3003
```

### Just the host UI
```bash
npm run start:host        # http://localhost:5173
```

> ⚠️ The host needs at least one server running to discover any tools. If you open the host with no servers up, the app chips will show "disconnected".

---

## 🖥️ Using the Chat UI (demo flow)

1. Open **http://localhost:5173**
2. Click the **app chips** at the top to connect: 📊 Marketing • 🌤️ Weather • 📋 Tasks
   - A green dot = connected, tools discovered
3. Type a query, e.g.
   - *"show marketing KPIs for last month"*
   - *"weather in Cary in degrees"*
   - *"show my tasks"*
   - *"compare Google vs Facebook"*
4. The reply contains a **text summary + an interactive dashboard** (charts, map, kanban) embedded in the chat

See `Docs/Test_Queries.md` for 60+ ready-to-paste demo queries.

---

## 🏗️ Production-style Build & Run

If you want to run without `tsx watch` / `vite --watch` (closer to a real deploy):

```bash
# 1. Build all 3 servers (compiles TS to dist-server/, bundles UI to dist/mcp-app.html)
npm run build:servers

# 2. Build the host
cd host && npm run build && cd ..

# 3. Start the compiled servers
npm run start:servers      # uses tsx still — for true prod swap to: node dist-server/main.js

# 4. Preview the built host
cd host && npm run preview
```

The single-file UI bundles live at `servers/<app>/dist/mcp-app.html` (everything inlined — JS, CSS, fonts) so that the sandboxed iframe can render with no cross-origin loads.

---

## 🗄️ Database (Marketing Dashboard)

The marketing server uses `database/marketing.db` (SQLite, ~3 MB seeded).

If KPIs come back as `0` or you see *"Cannot open database"*:

```bash
# Re-seed (idempotent — drops & rebuilds tables)
cd database && npm install && npm run seed
```

The path is auto-resolved for both dev (`tsx watch`) and prod (`dist-server/`) layouts via a fallback list inside `db.ts`, so you shouldn't normally need to touch it.

> 💡 The DB is seeded with metrics through **April 2026**. The query layer anchors "today" / "last 30 days" to the **latest date that exists in `DailyMetric`**, so demo data stays meaningful even after the system clock moves past the seeded range.

---

## 🛠️ Editing the In-Chat App UI

Each server's React UI lives in `servers/<app>/src/mcp-app.tsx` and is bundled to `servers/<app>/dist/mcp-app.html` by `vite-plugin-singlefile`.

When you run `npm run dev` (or `npm run start:marketing`), the per-server `start` script runs `vite build --watch` alongside `tsx watch`, so saving `mcp-app.tsx` rebuilds `dist/mcp-app.html` automatically. **Just refresh the browser** to see changes.

If a UI change isn't showing up:

```bash
cd servers/marketing-dashboard
npm run build         # one-shot rebuild of dist/mcp-app.html
```

Then hard-reload the browser (`Cmd+Shift+R`) to bust the iframe cache.

---

## 🩺 Common Issues & Fixes

| Symptom | Likely Cause | Fix |
|---|---|---|
| Host shows "disconnected" chips | A server didn't start | `curl http://localhost:300X/health` and check the terminal for that server |
| Dashboard renders blank / *"CORS blocked /src/mcp-app.tsx"* | Server is serving the un-bundled HTML | Run `npm run build` in that server's folder; make sure `dist/mcp-app.html` exists |
| KPIs all show `$0` / `0.00x` | System date is past the seeded data range, or DB not found | Re-seed the DB, or rely on the built-in "anchor to latest data" logic |
| *"Cannot open database because the directory does not exist"* | DB path resolution wrong | Confirm `database/marketing.db` exists at the project root |
| Port already in use | Previous server still running | `lsof -ti :3001 \| xargs kill -9` |
| LLM picks wrong tool | OpenAI key missing or rate-limited | Set `VITE_OPENAI_API_KEY` in `host/.env.local`; rule-based fallback will still handle obvious cases |
| Iframe blank but tool result is good in DevTools | Stale bundle | Hard-reload (`Cmd+Shift+R`) — iframes cache aggressively |

---

## 📂 Where Things Live

```
MCPApps/
├── package.json              ← root npm scripts (dev, build:*, start:*)
├── host/                     ← Chat UI (Vite + React, port 5173)
│   ├── src/components/ChatApp.tsx
│   └── src/services/{mcpClient,llmClassifier,appBridgeManager}.ts
├── servers/
│   ├── marketing-dashboard/  ← port 3001 (SQLite, 12 tools)
│   ├── weather-app/          ← port 3002 (Open-Meteo, 2 tools)
│   └── task-manager/         ← port 3003 (in-memory, 10 tools)
├── database/
│   └── marketing.db          ← seeded SQLite (re-seed via `npm run seed`)
└── Docs/                     ← architecture, presentation, this file, etc.
```

---

## 📋 5-Minute Demo Checklist

- [ ] `npm run dev` from project root
- [ ] Wait for all 4 services to print "ready"
- [ ] Open http://localhost:5173
- [ ] Connect Marketing + Weather + Tasks chips (all green)
- [ ] *"show marketing KPIs"* → dashboard with charts
- [ ] *"weather in Cary in degrees"* → weather app in °C
- [ ] *"show my tasks"* → kanban board
- [ ] *"compare Google vs Facebook"* → comparison charts
- [ ] (Optional) Open DevTools → Network → point out `tools/call` and `resources/read` JSON-RPC calls

---

**TL;DR**

```bash
npm run install:all     # once
npm run dev             # every time
# → open http://localhost:5173
```
