# MCP Chat Platform — Demo Notes

> A simple guide to explain **how our MCP app works** and **where the MCP App Framework comes in**.
> Use this as a cheat-sheet while giving the demo.

---

## 🎯 The One-Liner

> "We built a **ChatGPT-style chat** that can **talk to multiple apps** (Marketing, Weather, Tasks) using a **standard protocol (MCP)**. Each app can **render its own interactive UI inside the chat** — not just text."


---

## 🏗️ The 3 Main Pieces

### 1. **Host** (the chat app you see in the browser)
- React + Vite
- Has the chat box, message list, app chips
- Decides *which app* should answer the user's question (using GPT-4o-mini)

### 2. **MCP Servers** (the 3 backends)
- **Marketing Dashboard** → 12 tools (KPIs, campaigns, budget…)
- **Weather App** → 2 tools (get-weather, hourly)
- **Task Manager** → 10 tools (tasks, team, projects…)
- Each runs on its own port and is totally independent

### 3. **MCP App Framework** (the magic glue)
- Lets each server ship **an interactive UI** (not just text)
- So when you ask "show KPIs" → you get **live charts** in chat, not a JSON dump

---

## 🌀 How a Single Request Flows

**User types:** *"show Cary temp in degrees"*

```
1. User query
   ↓
2. LLM Classifier (OpenAI) → picks tool + arguments
   { tool: "get-weather", args: { city: "Cary", unit: "C" } }
   ↓
3. MCP Client sends JSON-RPC call to Weather Server (port 3002)
   ↓
4. Weather Server calls Open-Meteo API → gets live data
   ↓
5. Server returns:
   - text result (for summary)
   - _meta.ui.resourceUri → "ui://get-weather/mcp-app.html"
   ↓
6. Host sees the UI hint → does resources/read → downloads HTML
   ↓
7. Host mounts HTML inside a sandboxed <iframe>
   ↓
8. AppBridge (postMessage) connects host ↔ iframe
   ↓
9. User sees: 📝 text summary + 🎨 interactive weather dashboard
```

---

## 🎁 When Do We Use the MCP App Framework?

**Short answer:** whenever we want a **visual/interactive response**, not just text.

### Plain MCP (SDK only)
Used for: **text-only tools**
```ts
// Regular tool — returns text
server.tool("add", { a, b }, async ({a,b}) => ({
  content: [{ type: "text", text: `${a+b}` }]
}));
```

### MCP App Framework (`@modelcontextprotocol/ext-apps`)
Used for: **tools that need a UI (charts, maps, forms, kanban, etc.)**
```ts
// App tool — returns text + UI
registerAppTool(server, "get-weather", {
  // ...schema...
  _meta: { ui: { resourceUri: "ui://get-weather/mcp-app.html" } }
}, async ({city, unit}) => ({
  content: [{ type: "text", text: JSON.stringify(data) }]
}));

registerAppResource(server, "ui://get-weather/mcp-app.html",
  "ui://get-weather/mcp-app.html",
  { mimeType: RESOURCE_MIME_TYPE },  // "text/html+skybridge"
  async () => ({ text: htmlBundle })
);
```

### Rule of thumb
| If the answer is… | Use |
|---|---|
| A number, list, or sentence | Plain MCP tool |
| Charts, map, dashboard, kanban, form | **MCP App Framework** ⭐ |

---

## 🔑 Key APIs (Quick Reference)

### On the **Server** (`@modelcontextprotocol/ext-apps/server`)
| API | What it does |
|---|---|
| `registerAppTool()` | Register a tool that has a UI |
| `registerAppResource()` | Register the HTML bundle for that UI |
| `RESOURCE_MIME_TYPE` | The magic string `text/html+skybridge` |

### On the **Host** (`@modelcontextprotocol/ext-apps/app-bridge`)
| API | What it does |
|---|---|
| `AppBridge` | Connects host to an iframe securely |
| `PostMessageTransport` | How host and iframe talk (JSON-RPC over postMessage) |

### Standard MCP (both sides)
- `tools/list` — what can this server do?
- `tools/call` — run a tool
- `resources/read` — download the UI HTML

---

## 🗣️ What to Say During the Demo

### Opening (30 sec)
> "We built a chat that doesn't just reply with text — it can show **live dashboards, weather maps, kanban boards** inline. All over a standard protocol called **MCP (Model Context Protocol)**, which is like USB for AI apps."

### When you show the Marketing Dashboard
> "Watch — I type 'show me KPIs', and GPT figures out which tool to call. The **Marketing MCP Server** returns data **plus a self-contained HTML dashboard**. The host drops it into an iframe — charts and all. This is the **MCP App Framework** at work."

### When you show the Weather App
> "Same thing, but this server is **totally different code, different port**. Because they both speak MCP, our chat host didn't need any special integration. Plug-and-play."

### When you toggle °C / °F
> "Notice the LLM picked up the word 'degrees' and set `unit: C` in the tool arguments. The server queried Open-Meteo in Celsius, and the UI loaded with the Celsius toggle pre-selected — end-to-end intent flow."

### Closing
> "The power is: **any team can build an MCP app server** in Node, Python, whatever — and as long as it speaks the protocol, our chat can use it. Tomorrow we could add CRM, Jira, GitHub — no changes to the host."

---

## ❓ Likely Questions & Answers

**Q: Why not just build a normal web dashboard?**
> Because now a single chat can host **any number of apps** from different teams, and users discover them via natural language, not by hunting through menus.

**Q: Is this secure? Running HTML from a server sounds risky.**
> The UI runs in a **sandboxed iframe** (`sandbox="allow-scripts"` only, no same-origin). It talks to the host **only** through postMessage JSON-RPC — it can't access cookies, localStorage, or the DOM outside the iframe.

**Q: What if the LLM picks the wrong tool?**
> We have a **rule-based fallback** + **argument normalizer** that catches common cases (like "degrees" → Celsius). The LLM also gets a tailored prompt listing only the **currently connected apps**.

**Q: What is `text/html+skybridge`?**
> A special mime type from the MCP App spec that tells the host "this is an interactive App View, not just static HTML — please bridge it with postMessage."

**Q: Can this work with Claude Desktop / ChatGPT / other MCP hosts?**
> Yes — our servers are **vanilla MCP**, so any MCP-compliant host can connect. The App Framework is an official extension, also supported by emerging hosts.

---

## 📋 Demo Checklist

- [ ] Start servers: `npm run dev` from project root
- [ ] Open browser → host at `http://localhost:5173`
- [ ] Connect all 3 apps (click the chips)
- [ ] Demo 1: *"show marketing KPIs"* → **dashboard with charts**
- [ ] Demo 2: *"weather in Cary in degrees"* → **weather app in °C**
- [ ] Demo 3: *"show my tasks"* → **kanban board**
- [ ] Demo 4: *"compare Google vs Facebook performance"* → **comparison charts**
- [ ] Show browser DevTools → Network tab → point out `tools/call` and `resources/read` JSON-RPC

---

## 🗂️ File Map (in case someone asks "where's the code?")

| Thing | File |
|---|---|
| Chat UI | `host/src/components/ChatApp.tsx` |
| MCP Client | `host/src/services/mcpClient.ts` |
| AppBridge | `host/src/services/appBridgeManager.ts` |
| LLM routing | `host/src/services/llmClassifier.ts` |
| Marketing server | `servers/marketing-dashboard/server.ts` |
| Weather server | `servers/weather-app/server.ts` |
| Task server | `servers/task-manager/server.ts` |
| Weather UI (React) | `servers/weather-app/src/mcp-app.tsx` |

---

**One sentence to remember:**
> **MCP = protocol for tools. MCP App Framework = extension that lets those tools bring their own UI.**
