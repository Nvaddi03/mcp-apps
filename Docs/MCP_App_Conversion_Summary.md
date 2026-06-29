# MCP App Conversion: Marketing Dashboard

## Executive Summary
This document outlines the process and requirements for converting the existing marketing dashboard into an MCP (Model Context Protocol) App. The goal is to enable AI-driven, conversational access to marketing data, allowing users to ask questions and trigger actions via AI agents like Claude or ChatGPT.

---

## Important Note: Greenfield MCP App Project
> **You do not have any existing MCP App, tools, or resources. This is a from-scratch implementation. All MCP components (manifest, tools, resources, handlers, etc.) must be designed and built as part of this project.**

---

## Technology Stack
- **MCP SDK:** TypeScript (recommended and most mature)
- **Node.js:** For running the MCP App server
- **API Integration:** REST APIs (for dashboards with API backends)
- **Database Integration:** SQL (for dashboards with direct database access)
- **Optional:**
  - Python (for data processing or integration with Python-based dashboards)
  - React (if building a custom UI for the dashboard)
  - Docker (for containerized deployment)
- **Testing:** Claude Desktop or similar AI client
- **Version Control:** Git

---

## Chatbot Integration & User Experience
- The MCP App will be available for users to add to a chatbot interface (e.g., via a “+” button in the chat box).
- Once added, the app appears in the chat’s app list, and users can select it to start interacting.
- Users can ask natural language questions related to the app’s domain (e.g., “Show open houses” for a Zillow app, or “Show last week’s CAC” for the marketing dashboard app).
- The chatbot routes relevant queries to the MCP App, which processes the request and returns results/messages directly in the chat.
- This enables seamless, conversational workflows with business data and actions, all within the chat interface.

---

## Use Case Overview
- **Objective:** Allow AI to access, summarize, and interact with marketing data (e.g., "What was our CAC last week?", "Summarize top-performing ad sets.")
- **Outcome:** Users interact with marketing data through natural language, not just charts or dashboards.

---

## Requirements & Mapping
| Dashboard Element | MCP Equivalent | Example |
| :---- | :---- | :---- |
| KPI Cards (Total Spend, ROI) | Resource | marketing://summary/today |
| Charts/Tables (Daily Clicks) | Tool | get_daily_metrics(start_date, end_date) |
| Filters (Channel, Region) | Tool Arguments | channel="facebook" |
| Actions (Export, Refresh) | Tool | trigger_report_export() |

- **Integration Path:**
  - API Wrapper: MCP App proxies requests to existing REST APIs.
  - Direct Database: MCP App runs SQL queries on the dashboard database.

---

## MCP App Structure (per [MCP Apps Documentation](https://modelcontextprotocol.io/extensions/apps/overview))
- **Manifest (`mcp-app.json`)**: Declares app metadata, resources, tools, handlers, and dependencies.
- **Resources**: Read-only endpoints (e.g., KPI cards, summary data).
- **Tools**: Functions the AI can call (e.g., fetch chart data, export, refresh).
- **Handlers**: Code that implements each resource/tool, connecting to APIs or databases.
- **Packaging**: App is bundled for deployment and registration with an MCP server.
- **Documentation**: Each resource/tool is described for AI discoverability.

---

## From-Scratch Implementation Plan
1. **Requirements Gathering**
   - Meet with stakeholders to list all dashboard features and data sources.
   - Decide which features are Resources (read-only) and which are Tools (actions/functions).
2. **MCP App Project Initialization**
   - Install the MCP SDK: `npm create mcp-app@latest`
   - Scaffold a new MCP App project directory.
3. **Design the Manifest**
   - Draft the `mcp-app.json` manifest, listing all planned resources and tools.
   - Write clear descriptions and input/output schemas for each.
4. **Develop Handlers**
   - For each resource/tool, implement a handler that fetches or manipulates data from your API or database.
   - Ensure handlers return data in the required MCP format (JSON, tables, etc.).
5. **Iterative Testing**
   - Test each resource/tool locally with the MCP server as you build.
   - Use Claude Desktop or similar to validate AI access and responses.
6. **Documentation**
   - Document each resource/tool for AI discoverability and team onboarding.
7. **Packaging & Deployment**
   - Bundle the app for deployment.
   - Register the app with your MCP server and test end-to-end.
8. **Advanced Features (Optional)**
   - Add visualization resources for charts/tables.
   - Implement summarization tools for large datasets.

---

## Best Practices & Considerations
- **Security:** Restrict access to sensitive data.
- **Performance:** Summarize or paginate large datasets.
- **Documentation:** Clearly describe each resource/tool for AI discoverability.
- **Extensibility:** Design for easy addition of new features.

---

## References
- [MCP Apps Overview](https://modelcontextprotocol.io/extensions/apps/overview)
- [MCP Apps Structure](https://modelcontextprotocol.io/extensions/apps/structure)
- [MCP SDK Quickstart](https://modelcontextprotocol.io/extensions/apps/quickstart)

---

*If you share your current tech stack (e.g., React, Flask, Looker), a more tailored implementation guide can be provided.*
