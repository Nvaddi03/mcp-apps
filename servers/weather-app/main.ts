import express from "express";
import cors from "cors";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createWeatherServer } from "./server.js";

const PORT = parseInt(process.env.WEATHER_PORT || "3002", 10);

async function startHttpServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.post("/mcp", async (req, res) => {
    // Stateless mode: create a new server + transport per request
    const server = createWeatherServer();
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
    res.json({ status: "ok", name: "Weather App MCP Server" });
  });

  app.listen(PORT, () => {
    console.log(`🌤️  Weather App MCP Server running on http://localhost:${PORT}/mcp`);
  });
}

async function startStdioServer() {
  const server = createWeatherServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Weather App MCP Server running on stdio");
}

if (process.argv.includes("--stdio")) {
  startStdioServer().catch(console.error);
} else {
  startHttpServer().catch(console.error);
}
