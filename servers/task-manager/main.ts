import express from "express";
import cors from "cors";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createTaskManagerServer } from "./server.js";

const PORT = parseInt(process.env.TASK_PORT || "3003", 10);

async function startHttpServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.post("/mcp", async (req, res) => {
    // Stateless mode: create a new server + transport per request
    const server = createTaskManagerServer();
    try {
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      res.on("close", () => {
        transport.close();
        server.close();
      });
    } catch (error) {
      console.error("Error handling MCP request:", error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal server error" },
          id: null,
        });
      }
    }
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", name: "Task Manager MCP Server" });
  });

  app.listen(PORT, () => {
    console.log(`✅ Task Manager MCP Server running on http://localhost:${PORT}/mcp`);
  });
}

async function startStdioServer() {
  const server = createTaskManagerServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Task Manager MCP Server running on stdio");
}

if (process.argv.includes("--stdio")) {
  startStdioServer().catch(console.error);
} else {
  startHttpServer().catch(console.error);
}
