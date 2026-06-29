/**
 * AppBridge Manager
 * Creates sandboxed iframes for MCP App Views and bridges communication
 * using postMessage (JSON-RPC) between the View and the Host.
 *
 * Uses the official @modelcontextprotocol/ext-apps AppBridge + PostMessageTransport.
 */
import {
  AppBridge,
  PostMessageTransport,
} from "@modelcontextprotocol/ext-apps/app-bridge";
import type { McpClient, ToolCallResult } from "./mcpClient";

export interface AppInstance {
  id: string;
  toolName: string;
  serverId: string;
  bridge: AppBridge;
  iframe: HTMLIFrameElement;
  destroy: () => void;
}

let instanceCounter = 0;

/**
 * Creates an AppBridge-connected iframe for an MCP App View.
 *
 * @param html        The bundled single-file HTML returned from the UI resource
 * @param client      Our lightweight McpClient (for routing callServerTool)
 * @param toolName    The tool name
 * @param serverId    The server config id
 * @param container   The DOM element to mount the iframe into
 * @param toolArgs    The tool arguments that were sent
 * @param toolResult  The tool call result
 */
export function createAppInstance(
  html: string,
  client: McpClient,
  toolName: string,
  serverId: string,
  container: HTMLElement,
  toolArgs: Record<string, unknown>,
  toolResult: ToolCallResult
): AppInstance {
  const id = `app-${++instanceCounter}`;

  // Create the iframe — we use srcdoc so no separate origin is needed
  const iframe = document.createElement("iframe");
  iframe.id = id;
  iframe.style.cssText =
    "width:100%;height:600px;border:none;border-radius:12px;background:#fff;";
  iframe.sandbox.add("allow-scripts");

  // Write the HTML into the iframe using srcdoc
  iframe.srcdoc = html;
  container.appendChild(iframe);

  // Create AppBridge WITHOUT an MCP Client (we handle routing ourselves)
  const bridge = new AppBridge(
    null, // no MCP Client — we route manually
    { name: "MCP Apps Chat", version: "1.0.0" },
    { openLinks: {}, serverTools: {} }
  );

  // Route callServerTool from the View back to our lightweight McpClient
  bridge.oncalltool = async (params) => {
    const result = await client.callTool(params.name, (params.arguments ?? {}) as Record<string, unknown>);
    return result as unknown as Awaited<ReturnType<NonNullable<typeof bridge.oncalltool>>>;
  };

  // Route openLink from the View to the host browser
  bridge.onopenlink = async ({ url }) => {
    window.open(url, "_blank", "noopener,noreferrer");
    return {};
  };

  // When the View completes initialization, send it the tool input & result
  bridge.oninitialized = () => {
    bridge.sendToolInput({ arguments: toolArgs });
    bridge.sendToolResult(toolResult as unknown as Parameters<typeof bridge.sendToolResult>[0]);
  };

  // Resize iframe based on View's reported size
  bridge.onsizechange = ({ height }) => {
    if (height != null) {
      iframe.style.height = `${Math.min(height, 900)}px`;
    }
  };

  // Connect the bridge to the iframe via PostMessageTransport once loaded
  iframe.addEventListener("load", () => {
    const cw = iframe.contentWindow;
    if (!cw) return;
    const transport = new PostMessageTransport(cw, cw);
    bridge.connect(transport).catch((err) => {
      console.error("AppBridge connect failed:", err);
    });
  });

  const destroy = () => {
    bridge.teardownResource({}).catch(() => {});
    iframe.remove();
  };

  return { id, toolName, serverId, bridge, iframe, destroy };
}
