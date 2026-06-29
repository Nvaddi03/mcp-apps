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
  getTasks,
  addTask,
  updateTaskStatus,
  getTaskStats,
} from "./data.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function createTaskManagerServer(): McpServer {
  const server = new McpServer({
    name: "Task Manager",
    version: "1.0.0",
  });

  // ── Tool 1: get-tasks (has UI View — Kanban board) ──
  registerAppTool(
    server,
    "get-tasks",
    {
      title: "Get Tasks",
      description:
        "View and manage project tasks on an interactive Kanban board with drag-and-drop, filters, and priority labels",
      inputSchema: {
        project: z
          .string()
          .optional()
          .describe("Project ID (defaults to 'default')"),
      },
      _meta: {
        ui: {
          resourceUri: "ui://get-tasks/mcp-app.html",
        },
      },
    },
    async ({ project }) => {
      const data = getTasks(project || "default");
      if (!data) {
        return {
          content: [
            { type: "text" as const, text: `Project "${project}" not found.` },
          ],
        };
      }
      const stats = getTaskStats(project || "default");
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ ...data, stats }),
          },
        ],
      };
    }
  );

  // ── UI Resource ──
  registerAppResource(
    server,
    "ui://get-tasks/mcp-app.html",
    "ui://get-tasks/mcp-app.html",
    { mimeType: RESOURCE_MIME_TYPE },
    async () => {
      const htmlPath = resolve(__dirname, "dist", "mcp-app.html");
      const html = readFileSync(htmlPath, "utf-8");
      return {
        contents: [
          {
            uri: "ui://get-tasks/mcp-app.html",
            mimeType: RESOURCE_MIME_TYPE,
            text: html,
          },
        ],
      };
    }
  );

  // ── Tool 2: add-task (called from View) ──
  server.tool(
    "add-task",
    {
      title: z.string().describe("Task title"),
      description: z.string().optional().describe("Task description"),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
      assignee: z.string().optional(),
      dueDate: z.string().optional(),
      tags: z.array(z.string()).optional(),
    },
    async ({ title, description, priority, assignee, dueDate, tags }) => {
      const task = addTask({
        title,
        description: description || "",
        status: "todo",
        priority: priority || "medium",
        assignee: assignee || "Unassigned",
        dueDate: dueDate || "",
        tags: tags || [],
      });
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(task),
          },
        ],
      };
    }
  );

  // ── Tool 3: update-task-status (called from View drag/drop) ──
  server.tool(
    "update-task-status",
    {
      taskId: z.string().describe("Task ID"),
      status: z
        .enum(["todo", "in_progress", "done"])
        .describe("New task status"),
    },
    async ({ taskId, status }) => {
      const task = updateTaskStatus(taskId, status);
      if (!task) {
        return {
          content: [
            { type: "text" as const, text: `Task "${taskId}" not found.` },
          ],
        };
      }
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(task),
          },
        ],
      };
    }
  );

  return server;
}
