/**
 * MCP Client Service
 * Connects to MCP App Servers, discovers tools & resources, invokes tools.
 */

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  _meta?: {
    ui?: {
      resourceUri?: string;
    };
  };
}

export interface McpServerConfig {
  id: string;
  name: string;
  url: string;
  icon: string;
  description: string;
}

export interface ToolCallResult {
  content: { type: "text"; text: string }[];
  [key: string]: unknown;
}

// Known MCP servers
export const MCP_SERVERS: McpServerConfig[] = [
  {
    id: "marketing-dashboard",
    name: "Marketing Dashboard",
    url: "http://localhost:3001/mcp",
    icon: "📊",
    description: "View marketing KPIs, ad performance, and campaign analytics",
  },
  {
    id: "weather-app",
    name: "Weather App",
    url: "http://localhost:3002/mcp",
    icon: "🌤️",
    description: "Check weather forecasts with interactive maps and charts",
  },
  {
    id: "task-manager",
    name: "Task Manager",
    url: "http://localhost:3003/mcp",
    icon: "📋",
    description: "Manage tasks on an interactive Kanban board",
  },
];

/**
 * Lightweight MCP client using raw JSON-RPC over HTTP.
 * We use the StreamableHTTP transport by POSTing JSON-RPC to /mcp.
 */
export class McpClient {
  private url: string;
  private requestId = 0;

  constructor(url: string) {
    this.url = url;
  }

  private async rpc(method: string, params: Record<string, unknown> = {}) {
    const id = ++this.requestId;
    const body = { jsonrpc: "2.0", id, method, params };

    const res = await fetch(this.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`MCP RPC failed: ${res.status} ${res.statusText}`);
    }

    // StreamableHTTP may return SSE (text/event-stream) or plain JSON.
    const contentType = res.headers.get("content-type") || "";
    let json: any;

    if (contentType.includes("text/event-stream")) {
      // Parse SSE response — look for the JSON-RPC result in event data
      const text = await res.text();
      const lines = text.split("\n");
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.id === id || parsed.result || parsed.error) {
              json = parsed;
              break;
            }
          } catch {
            // skip non-JSON data lines
          }
        }
      }
      if (!json) {
        throw new Error("No valid JSON-RPC response found in SSE stream");
      }
    } else {
      const text = await res.text();
      json = JSON.parse(text);
    }
    if (json.error) {
      throw new Error(json.error.message || "RPC Error");
    }
    return json.result;
  }

  async initialize(): Promise<{ serverInfo: { name: string; version: string } }> {
    const result = await this.rpc("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "MCP Chat Host", version: "1.0.0" },
    });
    // Send initialized notification
    await fetch(this.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    });
    return result;
  }

  async listTools(): Promise<{ tools: McpTool[] }> {
    return this.rpc("tools/list");
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<ToolCallResult> {
    const result = await this.rpc("tools/call", { name, arguments: args });
    return result as ToolCallResult;
  }

  async readResource(uri: string): Promise<{ contents: { uri: string; mimeType: string; text: string }[] }> {
    return this.rpc("resources/read", { uri });
  }
}

/**
 * Connects to a server, initializes, and returns client + discovered tools.
 */
export async function connectToServer(
  config: McpServerConfig
): Promise<{ client: McpClient; tools: McpTool[] }> {
  const client = new McpClient(config.url);
  await client.initialize();
  const { tools } = await client.listTools();
  return { client, tools };
}
