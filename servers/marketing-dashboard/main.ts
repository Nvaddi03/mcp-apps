/**
 * Marketing Dashboard MCP App — Entry Point
 * Supports both HTTP (Streamable HTTP) and stdio transports.
 */
import express from "express";
import cors from "cors";
import { createServer } from "./server.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const PORT = parseInt(process.env.PORT || "3001", 10);
const useStdio = process.argv.includes("--stdio");

async function main() {
  if (useStdio) {
    // stdio transport — for use with Claude Desktop, VS Code, etc.
    const mcpServer = createServer();
    const transport = new StdioServerTransport();
    await mcpServer.connect(transport);
    console.error("[Marketing Dashboard] MCP server running on stdio");
  } else {
    // HTTP transport — for use with our chat host
    const app = express();
    app.use(cors());
    app.use(express.json());

    app.post("/mcp", async (req, res) => {
      // Stateless mode: create a new server + transport per request
      const mcpServer = createServer();
      try {
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
        });
        await mcpServer.connect(transport);
        await transport.handleRequest(req, res, req.body);
        res.on("close", () => {
          transport.close();
          mcpServer.close();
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

    // Health check
    app.get("/health", (_req, res) => {
      res.json({ status: "ok", server: "Marketing Dashboard", port: PORT });
    });

    app.listen(PORT, () => {
      console.log(
        `[Marketing Dashboard] MCP server listening on http://localhost:${PORT}/mcp`
      );
    });
  }
}

main().catch(console.error);
