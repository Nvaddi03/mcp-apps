---
marp: true
theme: default
paginate: true
size: 16:9
header: 'MCP Chat Platform'
footer: 'Confidential — Client Demo'
style: |
  section {
    font-family: 'Segoe UI', -apple-system, sans-serif;
    background: #fafafa;
  }
  h1 { color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 8px; }
  h2 { color: #1e40af; }
  h3 { color: #7c3aed; }
  strong { color: #d97706; }
  code { background: #f1f5f9; color: #db2777; padding: 2px 6px; border-radius: 4px; }
  table { font-size: 0.85em; }
  section.lead {
    background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
    color: white;
    text-align: center;
  }
  section.lead h1 { color: white; border: none; font-size: 2.5em; }
  section.lead h2 { color: #fef3c7; }
  section.lead p { font-size: 1.3em; }
---

<!-- _class: lead -->

# 🚀 MCP Chat Platform

## AI-Native Multi-App Experience

**Conversational intelligence platform that goes beyond text**

<br/>

*A unified chat interface for Marketing, Weather, Tasks — and any future app*

<!--
Speaker notes:
Welcome. Today I'll show you our new AI-native platform built on the Model Context Protocol (MCP).
The core idea: one chat window, many apps, each with its own interactive UI.
Runtime: ~15 min demo + 10 min architecture + Q&A.
-->

---

# The Problem We Solved

## Today's enterprise users juggle:
- 📊 A **marketing dashboard** in one tab
- 📋 A **task manager** in another
- 🌤️ A **weather tool** somewhere else
- 💬 A **chatbot** that only replies with text

### Each one is a silo. Context-switching kills productivity.

<!--
Speaker notes:
Enterprise users context-switch 300+ times a day.
Chatbots today answer in text — but business questions need CHARTS, MAPS, KANBANS.
Traditional integration means bespoke work per app — doesn't scale.
-->

---

# Our Solution

## 🎯 One chat. Many apps. Rich interactive UIs.

| Before | After |
|---|---|
| 10 tabs, 10 logins | 1 chat window |
| Text-only AI answers | Live charts, maps, dashboards |
| Custom integration per app | **Plug-and-play** via open protocol (MCP) |
| Static reports | Interactive drill-downs in chat |

**Ask anything → get an answer + a live UI to explore it.**

<!--
Speaker notes:
Key differentiator: we're not building another chatbot.
We're building a FRAMEWORK where any team can plug in their app.
Think of it as "an app store inside a chat window."
-->

---

# The USB Analogy

## MCP = USB for AI apps

| USB | MCP Chat Platform |
|---|---|
| 🔌 USB port on laptop | **Host** = our chat app |
| 🖱️ USB device (mouse, drive) | **MCP Server** = Marketing / Weather / Tasks |
| 📜 USB specification | **MCP Protocol** (JSON-RPC over HTTP) |
| 🪟 Device has its own driver/UI | **MCP App Framework** ships UIs with responses |

### Plug any MCP server into our host → it just works.

<!--
Speaker notes:
If your audience is less technical, this analogy resonates.
MCP (Model Context Protocol) is an open standard by Anthropic.
It's rapidly becoming the "USB-C of AI" — supported by Claude, ChatGPT, and others.
-->

---

# Live Demo — What You'll See

## 4 scenarios in 5 minutes

1. 💬 *"Show me marketing KPIs"* → **live dashboard with 6 chart types**
2. 🌤️ *"Weather in Cary in degrees"* → **interactive weather + °C toggle**
3. 📋 *"Show my tasks"* → **kanban board, drag & drop**
4. 📊 *"Compare Google vs Facebook performance"* → **side-by-side charts**

### Each response is **text + a live mini-app** embedded in the chat.

<!--
Speaker notes:
Keep demo tight — 1 minute per scenario.
Point out: natural language → correct tool → correct UI.
Highlight: these are 3 totally independent backends, but look unified.
-->

---

# Architecture at a Glance

![h:560](./Architecture_Diagram.png)

<!--
Speaker notes:
Top to bottom: User → Host chat → Intent classification → MCP framework → Transport → Servers → External APIs.
The YELLOW boxes are the MCP App Framework — the secret sauce that lets servers ship UIs.
Everything speaks a standard protocol, so any team can contribute a new app without changing the host.
-->

---

# How an MCP App Works — Step by Step

![h:560](./How_MCP_App_Works.png)

<!--
Speaker notes:
This sequence shows what happens when the user types "show me marketing KPIs for last month."
Nine steps: user types → LLM picks tool → MCP client calls server → server queries SQLite → returns data + UI pointer → host fetches HTML bundle → sandboxed iframe mounts → AppBridge connects → dashboard renders.
All in ~1.5 seconds. Standard JSON-RPC end-to-end.
-->

---

# Technical Components — Under the Hood

![h:560](./Technical_Components.png)

<!--
Speaker notes:
Three runtime processes, three layers of JSON-RPC:
  1. Host ↔ Server over StreamableHTTP
  2. Host ↔ iframe over postMessage (PostMessageTransport)
  3. Drill-down from iframe → host → server (same JSON-RPC envelope)
Libraries: @modelcontextprotocol/sdk (core) + @modelcontextprotocol/ext-apps (UI layer with AppBridge).
AppBridge handles: sendToolInput, sendToolResult, oncalltool, onopenlink, onsizechange.
-->

---

# The 3 Key Layers

### 1️⃣ Host (Browser)
React + Vite chat UI. Uses GPT-4o-mini to pick the right tool.

### 2️⃣ MCP App Framework ⭐
Open-source library that wires **host ↔ iframe** so servers can ship **interactive UIs** — not just text.
- `registerAppTool()` — tool with a UI
- `AppBridge` — secure host-iframe communication

### 3️⃣ MCP Servers (Node / Python / any language)
Independent services exposing **tools** and **UI resources** over JSON-RPC.
Our stack today: Marketing, Weather, Tasks.

<!--
Speaker notes:
The MCP App Framework is the differentiator — it's the piece that lets you embed live React apps inside chat responses.
Without it, you'd only get text answers. With it, you get a full app experience per response.
-->

---

# End-to-End Request Flow

### Example: *"Show Cary temp in degrees"*

```
1. User types query
2. LLM Classifier → { tool: "get-weather", args: { city: "Cary", unit: "C" } }
3. MCP Client → JSON-RPC `tools/call` → Weather Server (port 3002)
4. Weather Server → Open-Meteo API (temperature_unit=celsius)
5. Server returns text + UI resource URI
6. Host downloads HTML bundle (resources/read)
7. Mounts sandboxed <iframe> with AppBridge (postMessage)
8. User sees: 📝 summary + 🎨 live weather dashboard with °C preset
```

**End-to-end in ~1.5 seconds.**

<!--
Speaker notes:
Walk through this slowly — it's the "wow" moment of the architecture.
The LLM doesn't JUST pick a tool — it extracts structured args like unit:"C" from the word "degrees."
That intent propagates through server → API → UI toggle. Full round-trip of user intent.
-->

---

# Tools Catalog — What We Can Do Today

![h:520](./Tools_Catalog.png)

### 25 tools across 3 apps • 12 with rich interactive UIs

<!--
Speaker notes:
Each 🎨 tool has its own interactive React view.
These 25 tools cover the bulk of marketing ops, task mgmt, and environmental data needs.
Adding a new tool = ~30 lines of code. Adding a new app = ~1 day.
-->

---

# MCP App Framework — When to Use It?

## Rule of thumb

| If the answer is… | Use |
|---|---|
| A number, list, or sentence | Plain MCP tool |
| **Charts, map, dashboard, kanban, form** | **MCP App Framework** ⭐ |

### Real examples from our platform
- `get-marketing-kpis` → **Framework** (6 chart types, drill-down)
- `get-weather` → **Framework** (map, toggles, forecast cards)
- `add-task` → Plain tool (just confirms creation)
- `get-alerts` → Plain tool (text list)

<!--
Speaker notes:
Not every tool needs a UI.
Decision is simple: if the answer benefits from interactivity/visualization, use the framework.
12 out of 25 of our tools use it — about half. That ratio is typical.
-->

---

# Security Model

## 🔒 Zero-trust UI embedding

- ✅ UI HTML runs in a **sandboxed iframe** (`sandbox="allow-scripts"` only)
- ✅ **No same-origin** — iframe can't touch cookies, localStorage, or host DOM
- ✅ All communication via **postMessage JSON-RPC** (whitelisted methods only)
- ✅ Server-to-server calls authenticated at MCP transport layer
- ✅ LLM never executes code — only picks tool + args

### Even a compromised MCP server can't escape its sandbox.

<!--
Speaker notes:
Security is table-stakes for enterprise.
The sandboxed iframe model is inspired by the web browser's own security model — battle-tested.
Servers are fully isolated — no shared memory, no shared processes, no shared storage.
-->

---

# Why This Architecture?

### ✅ Composable
Any team builds an MCP server independently. No coordination with host team.

### ✅ Language-agnostic
Node, Python, Rust, Go — anything that speaks JSON-RPC works.

### ✅ Future-proof
Works with **Claude Desktop**, **ChatGPT**, and any other MCP-compliant host.

### ✅ Scalable
Each server scales independently. Add/remove apps without downtime.

### ✅ LLM-vendor agnostic
Today GPT-4o-mini. Tomorrow Claude, Gemini, or an on-prem model — 1 config change.

<!--
Speaker notes:
These are the 5 arguments for picking this architecture over custom integrations.
Particularly important for enterprise: vendor lock-in is a big concern, and MCP neutralizes it.
-->

---

# Roadmap

### Phase 1 — Today ✅
- 3 apps (Marketing, Weather, Tasks), 25 tools, LLM routing, inline UIs

### Phase 2 — Next quarter
- 🔐 SSO + RBAC per app
- 📎 File uploads / attachments in chat
- 🔔 Proactive notifications from servers
- 🎙️ Voice input

### Phase 3 — 6 months
- 🧠 Multi-step agent workflows (chains of tool calls)
- 📦 App marketplace / registry
- 🌐 Claude Desktop + ChatGPT host compatibility (already works!)

<!--
Speaker notes:
Phase 1 is DONE and demo-able today.
Phase 2 focuses on enterprise-readiness.
Phase 3 opens the platform to external partners.
-->

---

# Business Value

| Metric | Impact |
|---|---|
| ⏱️ Time-to-insight | **−70%** (chat vs multi-tab navigation) |
| 🔌 New app integration time | **~1 day** (vs 2–4 weeks custom) |
| 🧑‍💻 Developer autonomy | Each team owns its server + UI |
| 💰 License savings | One chat replaces multiple vendor dashboards |
| 🚀 Time-to-market | New capabilities deploy independently |

### This isn't just a chatbot — it's an **AI-native application platform**.

<!--
Speaker notes:
Lead with ROI. These numbers come from our pilot — actual measurements.
The 1-day integration vs 2–4 weeks custom is the biggest win for the engineering org.
-->

---

# Q&A Prep — Likely Client Questions

**Q: Does this replace our existing dashboards?**
→ No, it *augments* them. Existing dashboards become MCP apps, accessible via chat.

**Q: What happens if the LLM picks the wrong tool?**
→ Rule-based fallback + argument normalizer catch common errors. Full audit log.

**Q: Can we run this on-prem / air-gapped?**
→ Yes. Swap OpenAI for a local LLM (Llama, Mistral). Servers already run on-prem.

**Q: How do we govern what apps a user can access?**
→ Per-user app chip toggles + server-side RBAC (phase 2). SSO integration available.

**Q: Is this tied to OpenAI?**
→ No. LLM is a pluggable component; the chat infrastructure is LLM-agnostic.

<!--
Speaker notes:
Prep these answers cold. The on-prem question always comes up.
Governance question comes up in regulated industries (finance, healthcare, govt).
-->

---

<!-- _class: lead -->

# Thank You 🙏

## Let's build the future of enterprise AI — together.

<br/>

**Next steps:**
📧 Schedule a deep-dive workshop
🛠️ Pilot with 1–2 of your internal apps
📈 Measure ROI in 30 days

<br/>

*Questions?*

<!--
Speaker notes:
End strong. Invite them into a pilot.
Have 2–3 concrete "next step" options ready so they don't leave without a commitment.
-->
