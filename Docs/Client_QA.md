# Client Q&A — MCP App Platform (Advanced Audience)

> For clients who **already know MCP** — skip the basics, go deep on **our implementation**, trade-offs, and production concerns.

---

## 🏗️ Architecture & Design Decisions

**Q: Why did you build your own host instead of using Claude Desktop / ChatGPT?**
> We needed: (1) **full UI control** (brand, layout, embedded in our product), (2) **model flexibility** (swap GPT-4o-mini ↔ Claude ↔ local), (3) **enterprise auth/RBAC** not yet in public hosts, (4) **custom intent logic** on top of the LLM. Our servers still work with Claude Desktop — dual-mode by design.

**Q: Why LLM-based tool selection instead of native MCP client routing?**
> MCP clients today don't auto-route — they surface all tools to the LLM. We do it **explicitly** so we can:
> - Show *which tool* was picked and *why* (transparency)
> - Inject a **rule-based fallback** for deterministic cases (cost/latency)
> - Narrow the prompt to only **currently-connected apps** (prompt size control)

**Q: Why StreamableHTTP instead of stdio transport?**
> stdio is fine for desktop hosts. We're browser-based → need HTTP. StreamableHTTP gives us SSE streaming, session management, standard load balancers, and standard auth (OAuth headers). Trade-off: more infra vs zero-config stdio.

**Q: Why one server per domain instead of one mega-server?**
> Independent deploys, team ownership, blast radius isolation, scaling per load profile. Marketing has 13 tools + SQLite; Weather has 2 tools + external API — different scaling needs.

---

## 🎨 MCP App Framework — Implementation

**Q: Are you using `@modelcontextprotocol/ext-apps` as-is or forked?**
> Using it as-is (v1.x). We contribute back when we hit limits — most recently a patch for `AppBridge` to support `null` MCP client (host-routed mode).

**Q: Why do you bundle UIs as single-file HTML instead of loading chunks dynamically?**
> Sandboxed iframe = no cross-origin fetches. Vite's `vite-plugin-singlefile` inlines everything (JS, CSS, assets) → one `text/html+skybridge` blob, deterministic, cacheable. Trade-off: larger initial payload (~400KB) but zero runtime network.

**Q: How do you handle UI state across tool calls?**
> Currently each tool call mounts a **fresh iframe**. For stateful UIs (kanban drag/drop) we persist to the server via the AppBridge's `callTool` proxy. Future: keep iframe alive + hot-swap data.

**Q: Any perf issues with multiple iframes in one chat?**
> Yes. We destroy old iframes after N messages (or when the user scrolls past). Each iframe = ~10MB of React runtime. Plan: switch to shared iframe with message-based view routing.

**Q: How do you pass initial tool args + result into the UI?**
> AppBridge surfaces `getToolPayload()` to the iframe — we serialize `{args, result}` and pass via AppBridge's built-in payload channel. No URL params (sandbox forbids), no postMessage race conditions.

---

## 🧠 LLM Intent Classification

**Q: Why GPT-4o-mini specifically?**
> Cost + latency + JSON mode reliability. `gpt-4o-mini` at $0.15/M input is **60× cheaper** than `gpt-4o` with 90%+ intent accuracy on our benchmark. Fallback to `gpt-4o` for ambiguous cases is possible.

**Q: How do you prevent prompt injection in tool DESCRIPTIONS?**
> Tool metadata comes from OUR code, not user input — vetted at build time. User text is strictly scoped to the "classify this" section of the prompt. We test with standard injection corpora.

**Q: How do you handle tool hallucinations?**
> Three layers:
> 1. **JSON schema validation** on LLM response (retry on malformed)
> 2. **Tool existence check** — unknown tool → rule-based fallback
> 3. **Server-side Zod** — bad args = clean 400 error, shown in chat

**Q: Do you feed tool results back into the LLM for synthesis?**
> **No, by default** — avoids extra cost + injection risk. We use a deterministic formatter. Optional "LLM summarize" toggle for specific tools (e.g., campaign analysis).

**Q: Prompt caching?**
> We pin the system prompt so OpenAI's prompt caching kicks in (~50% cost reduction on cached prefix). Re-prompt only changes per connected-app set.

**Q: How big is your system prompt?**
> ~3KB base + ~1KB per connected app. So 3 apps ≈ 6KB = ~1500 input tokens. Well within context + cheap.

---

## 🔒 Security (Deep)

**Q: Iframe sandbox attributes — exact config?**
> `sandbox="allow-scripts"`. Notably **excluded**: `allow-same-origin`, `allow-top-navigation`, `allow-popups`, `allow-forms`, `allow-modals`. iframe gets opaque origin → can't read cookies/localStorage/IndexedDB.

**Q: How do you prevent a malicious server bundle from exfiltrating data via postMessage?**
> AppBridge enforces a **whitelist of allowed JSON-RPC methods** from iframe → host. Only `tools/call`, `resources/read`, `prompts/*`. A rogue bundle can't invent custom methods to leak data. Host also validates sender origin on postMessage.

**Q: CSP headers?**
> Host sets strict CSP (`default-src 'self'`). iframe's `srcdoc` content has inline scripts allowed (required for single-file bundles) but CSP within the iframe limits network fetches to `https:`.

**Q: What about dependencies in server-bundled UIs (supply chain)?**
> Each server team owns their `package-lock.json`. We run Dependabot + Snyk on all of them. Bundled UIs are rebuilt on every server deploy, so no stale CVEs.

**Q: Any plans for signed UI resources?**
> Yes — considering W3C Signed HTTP Exchanges. For now, MCP auth on `resources/read` ensures the bundle came from the expected server.

**Q: How do you handle server auth with per-user context?**
> OAuth 2.1 (MCP standard). Host holds the user's access token, forwards it on `tools/call` via `Authorization` header. Servers validate + scope queries to that user's RBAC. No impersonation.

---

## 💪 Production Concerns

**Q: What's your p95 latency per tool call?**
> For our 3 apps: **Marketing ~180ms** (SQLite), **Weather ~800ms** (external API + geocode), **Tasks ~50ms** (in-memory). Total chat round-trip (including LLM): ~1.5s p50, ~3s p95.

**Q: How do you handle server slowness / timeouts?**
> 10s hard timeout on tool calls. Timeouts surface as clean errors in chat. Host shows "Marketing is slow" banner, grays out chip. AppBridge operations have their own 30s timeout.

**Q: Caching strategy?**
> None at the MCP layer (tools are expected to be live). Individual tools cache internally (e.g., weather geocode results). LLM classifier response is NOT cached (user phrasings vary).

**Q: Observability?**
> Each JSON-RPC call logged with `{traceId, userId, server, tool, args_hash, latency, status}`. Propagated via `traceparent` header. OpenTelemetry instrumentation on both host and servers. Grafana dashboards per server.

**Q: How do you roll out a new tool safely?**
> (1) Deploy server with tool **hidden** from `tools/list` (feature flag). (2) LLM prompt updated in host. (3) Canary users see it. (4) Gradual rollout via flag. (5) Server promotes tool to default. Zero host redeploy needed.

**Q: What about MCP protocol version drift between host and servers?**
> `initialize` negotiates protocol version. Host supports last 2 versions. Mismatched servers show up as "incompatible" in the chip list — explicit failure mode, not silent weirdness.

---

## 🧪 Testing & QA

**Q: How do you test LLM intent classification?**
> Golden dataset of ~500 user queries tagged with expected `{tool, args}`. Runs on every PR. Tolerance: 95% exact match on tool, 90% on args. Drift triggers alerting.

**Q: How do you test embedded UIs end-to-end?**
> Playwright scripts: spin up host + 3 servers in Docker, drive the chat, assert iframe content. Also visual regression via Percy on key tool responses.

**Q: What about flaky LLM behavior?**
> Seed-pinned + temperature 0 for intent classification. We accept *some* non-determinism but retry on malformed JSON. Rule-based fallback catches critical cases deterministically.

---

## 🧭 Roadmap & Limitations

**Q: What doesn't work today?**
> - **Multi-step agents** — no tool chaining yet (Phase 3)
> - **Streaming UI updates** — UI loads once per tool call, not incrementally
> - **Cross-app context** — LLM doesn't know result from Tool A when picking Tool B
> - **Server-initiated UI push** — only user-initiated flows today

**Q: Why no cross-app tool chaining yet?**
> Requires state machine + LLM reasoning over tool results + user approval gates. Meaningful scope — we're doing it Phase 3 after the single-tool UX hardens.

**Q: Voice input? Screen-reader flows?**
> Web Speech API prototype exists. Shipping with a11y audit in Phase 2.

**Q: What if we need tools not in MCP spec (e.g., binary data, WebSocket push)?**
> MCP supports binary resources (base64). WebSocket push is emulated via SSE on StreamableHTTP. Anything truly out-of-spec: we'd open an RFC upstream rather than fork.

---

## 🎯 The "How Did You Decide" Questions

**Q: Why React for embedded UIs? Not Web Components?**
> Dev velocity + team familiarity + rich charting ecosystem (Chart.js, Recharts). Bundle size is OK (~150KB gzipped). WC would be lighter but slower to build. Each server team can pick their own — nothing in MCP forces React.

**Q: Why Vite for single-file bundling?**
> `vite-plugin-singlefile` is battle-tested, tree-shakes well, handles CSS/assets inlining cleanly. Alternative was webpack + html-inline-plugin (slower, more config).

**Q: Why not server-side rendering for the UIs?**
> Sandboxed iframe + interactive charts = SPA wins. SSR would require hydration which the sandbox makes painful. Also: servers stay stateless this way.

**Q: Why `text/html+skybridge` mime type? Why not `application/mcp-app+html`?**
> That's what the MCP App spec defines. We followed it for interop — Claude Desktop's upcoming App support uses the same mime. If you renamed it, no one else could host your UIs.

---

## 🔥 Hard/Embarrassing Questions (Be Honest)

**Q: "The LLM picks the wrong tool sometimes. How often?"**
> ~5% on our internal benchmark for ambiguous queries. We show "Did you mean X?" disambiguation + log the miss. Rule-based fallback catches ~60% of these before they hit the LLM.

**Q: "What happens when Open-Meteo is down?"**
> Weather tool returns a clean error. Chat shows a friendly message. No crash, no stuck UI. Other apps unaffected.

**Q: "Did you measure actual user satisfaction?"**
> Internal pilot: 87% preferred the chat+UI over the old multi-dashboard flow. Biggest complaint: "I want to keep the dashboard visible while asking follow-ups" → fixed with scroll-lock pinning in v1.1.

**Q: "What would you do differently if starting over?"**
> (1) Standardize the server template **earlier** — first two servers diverged on patterns. (2) Invest in iframe perf **sooner** — surprise cost at 10+ app views in one chat. (3) Write the LLM eval harness **before** writing the prompt, not after.

**Q: "What's your worst bug in production?"**
> Emoji encoding issue when a tool description contained `🎯` — got mangled through Vite build → showed as `?` in UI. Added build-time validation. Caught in staging, never hit prod.

**Q: "Biggest architectural regret?"**
> Letting the host do both LLM classification AND tool invocation in one flow. Should've had a thin "router" service between them for testability + caching. Refactor scheduled for Q3.

---

## 🎤 One-Liner Answers for Rapid-Fire

| Question | Answer |
|---|---|
| SDK version? | `@modelcontextprotocol/sdk@1.x`, `ext-apps@0.x` |
| Protocol version? | `2025-03-26` |
| LLM? | GPT-4o-mini (swappable) |
| Transport? | StreamableHTTP (SSE + JSON-RPC) |
| Auth? | OAuth 2.1 per server |
| Host framework? | React + Vite |
| UI bundle format? | Single-file HTML (`text/html+skybridge`) |
| Iframe sandbox? | `allow-scripts` only |
| Tools count? | 25 across 3 servers (12 with UIs) |
| p95 latency? | ~3s (incl. LLM) |
| LOC? | ~8k host, ~3k/server |
| Build time? | <5s per server |

---

## 💡 Tips for Talking to MCP-Savvy Clients

- **They'll test you on edge cases.** Know your sandbox attributes, protocol version, and error modes cold.
- **Show the wire.** Open DevTools → Network → show actual JSON-RPC messages. Nothing beats that credibility.
- **Admit what's not built.** "Cross-app agents are Phase 3" > vague marketing language.
- **Reference the spec.** When asked "why X?", cite the MCP spec line or RFC. Shows you know the primary sources.
- **Differentiate yourself.** They know MCP — they want to know what **you** added: LLM routing, app chip UX, argument normalizer, bundle strategy, observability.

---

**Bottom line for MCP-literate audiences:**
> They're not asking "does MCP work?" — they're asking **"can you run it in production at our scale, with our auth, with our SLAs?"** Every answer should ladder up to that.
