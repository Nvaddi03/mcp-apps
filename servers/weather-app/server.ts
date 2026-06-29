import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  registerAppTool,
  registerAppResource,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import {
  getWeatherData,
  getHourlyForecast,
} from "./data.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function createWeatherServer(): McpServer {
  const server = new McpServer({
    name: "Weather App",
    version: "1.0.0",
  });

  // ── Tool 1: get-weather (has UI view) ──
  registerAppTool(
    server,
    "get-weather",
    {
      title: "Get Weather",
      description:
        "Get current weather, hourly forecast, and 7-day forecast for a city with an interactive map and charts",
      inputSchema: {
        city: z
          .string()
          .describe(
            "City name (e.g. 'New York', 'London', 'Tokyo', 'San Francisco', 'Sydney')"
          ),
        unit: z
          .enum(["F", "C"])
          .optional()
          .describe("Temperature unit: F for Fahrenheit (default), C for Celsius"),
      },
      _meta: {
        ui: {
          resourceUri: "ui://get-weather/mcp-app.html",
        },
      },
    },
    async ({ city, unit }) => {
      const data = await getWeatherData(city, unit || "F");
      if (!data) {
        return {
          content: [
            {
              type: "text" as const,
              text: `City "${city}" not found. Try a different spelling or a major city name (e.g. "Paris", "Mumbai", "Chicago").`,
            },
          ],
        };
      }
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ ...data, defaultUnit: unit || "F" }),
          },
        ],
      };
    }
  );

  // ── UI Resource ──
  registerAppResource(
    server,
    "ui://get-weather/mcp-app.html",
    "ui://get-weather/mcp-app.html",
    { mimeType: RESOURCE_MIME_TYPE },
    async () => {
      // Resolve the bundled HTML — works in both dev (tsx from project root)
      // and prod (compiled JS in dist-server/).
      const candidates = [
        resolve(__dirname, "dist", "mcp-app.html"),         // dev: weather-app/dist/mcp-app.html
        resolve(__dirname, "..", "dist", "mcp-app.html"),   // prod: weather-app/dist-server/.. → weather-app/dist
      ];
      let html = "";
      for (const p of candidates) {
        try { html = readFileSync(p, "utf-8"); break; } catch { /* try next */ }
      }
      if (!html) throw new Error(`mcp-app.html not found in any of: ${candidates.join(", ")}`);
      return {
        contents: [
          {
            uri: "ui://get-weather/mcp-app.html",
            mimeType: RESOURCE_MIME_TYPE,
            text: html,
          },
        ],
      };
    }
  );

  // ── Tool 2: get-hourly-detail (called from within the View) ──
  server.tool(
    "get-hourly-detail",
    {
      city: z.string().describe("City name"),
    },
    async ({ city }) => {
      const hourly = await getHourlyForecast(city);
      if (!hourly) {
        return {
          content: [
            { type: "text" as const, text: `City "${city}" not found.` },
          ],
        };
      }
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ hourly }),
          },
        ],
      };
    }
  );

  return server;
}
