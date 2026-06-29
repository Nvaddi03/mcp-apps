import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@modelcontextprotocol/ext-apps";

/* ── Types ── */
interface Task {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high" | "critical";
  assignee: string;
  dueDate: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

interface TaskData {
  name: string;
  description: string;
  tasks: Task[];
  stats: {
    total: number;
    todo: number;
    inProgress: number;
    done: number;
    byPriority: Record<string, number>;
    byAssignee: Record<string, number>;
  };
}

type StatusColumn = "todo" | "in_progress" | "done";

/* ── Colors ── */
const PRIORITY_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  critical: { bg: "#fef2f2", text: "#dc2626", dot: "#ef4444" },
  high: { bg: "#fff7ed", text: "#ea580c", dot: "#f97316" },
  medium: { bg: "#fffbeb", text: "#d97706", dot: "#f59e0b" },
  low: { bg: "#f0fdf4", text: "#16a34a", dot: "#22c55e" },
};

const COLUMN_CONFIG: Record<StatusColumn, { title: string; color: string; bg: string; icon: string }> = {
  todo: { title: "To Do", color: "#6366f1", bg: "#eef2ff", icon: "📋" },
  in_progress: { title: "In Progress", color: "#f59e0b", bg: "#fffbeb", icon: "🔄" },
  done: { title: "Done", color: "#22c55e", bg: "#f0fdf4", icon: "✅" },
};

/* ── Styles ── */
const s = {
  container: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    background: "#f8fafc",
    minHeight: "100vh",
    padding: 0,
  },
  header: {
    background: "#fff",
    borderBottom: "1px solid #e2e8f0",
    padding: "20px 28px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  projectName: {
    fontSize: "22px",
    fontWeight: 700,
    color: "#1e293b",
    margin: 0,
  },
  statsRow: {
    display: "flex",
    gap: "20px",
    padding: "16px 28px",
    background: "#fff",
    borderBottom: "1px solid #e2e8f0",
  },
  statBadge: (color: string) => ({
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 14px",
    borderRadius: "20px",
    fontSize: "13px",
    fontWeight: 600,
    background: `${color}15`,
    color,
  }),
  board: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "16px",
    padding: "20px 28px",
  },
  column: {
    background: "#fff",
    borderRadius: "14px",
    border: "1px solid #e2e8f0",
    overflow: "hidden",
  },
  columnHeader: (color: string, bg: string) => ({
    padding: "14px 16px",
    background: bg,
    borderBottom: `2px solid ${color}`,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  }),
  columnTitle: (color: string) => ({
    fontSize: "14px",
    fontWeight: 700,
    color,
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
  }),
  columnCount: (color: string) => ({
    background: color,
    color: "#fff",
    borderRadius: "10px",
    padding: "2px 8px",
    fontSize: "12px",
    fontWeight: 700,
  }),
  columnBody: {
    padding: "12px",
    minHeight: "200px",
  },
  card: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    padding: "14px",
    marginBottom: "10px",
    cursor: "grab",
    transition: "all 0.15s ease",
    boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
  },
  cardHover: {
    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
    borderColor: "#c7d2fe",
  },
  cardTitle: {
    fontSize: "14px",
    fontWeight: 600,
    color: "#1e293b",
    marginBottom: "6px",
    lineHeight: 1.3,
  },
  cardDesc: {
    fontSize: "12px",
    color: "#64748b",
    lineHeight: 1.4,
    marginBottom: "10px",
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical" as const,
    overflow: "hidden",
  },
  cardMeta: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "11px",
  },
  tag: {
    display: "inline-block",
    padding: "2px 8px",
    borderRadius: "6px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "11px",
    marginRight: "4px",
    marginBottom: "4px",
  },
  priorityDot: (color: string) => ({
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: color,
    display: "inline-block",
    marginRight: "4px",
  }),
  priorityBadge: (bg: string, color: string) => ({
    fontSize: "11px",
    padding: "2px 8px",
    borderRadius: "6px",
    background: bg,
    color,
    fontWeight: 600,
  }),
  assignee: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "12px",
    color: "#64748b",
  },
  avatar: (name: string) => {
    const hue = name.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    return {
      width: "22px",
      height: "22px",
      borderRadius: "50%",
      background: `hsl(${hue}, 60%, 70%)`,
      color: "#fff",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: "10px",
      fontWeight: 700,
    };
  },
  dueDate: (overdue: boolean) => ({
    fontSize: "11px",
    color: overdue ? "#dc2626" : "#94a3b8",
  }),
  addBtn: {
    width: "100%",
    padding: "10px",
    border: "2px dashed #cbd5e1",
    borderRadius: "10px",
    background: "transparent",
    color: "#94a3b8",
    fontSize: "13px",
    cursor: "pointer",
    transition: "all 0.15s",
    fontWeight: 500,
  },
  toolbar: {
    display: "flex",
    gap: "8px",
  },
  toolbarBtn: {
    padding: "8px 16px",
    borderRadius: "8px",
    border: "1px solid #e2e8f0",
    background: "#fff",
    color: "#475569",
    fontSize: "13px",
    fontWeight: 500,
    cursor: "pointer",
    transition: "all 0.15s",
  },
  filterActive: {
    background: "#6366f1",
    color: "#fff",
    borderColor: "#6366f1",
  },
  modal: {
    position: "fixed" as const,
    inset: 0,
    background: "rgba(0,0,0,0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
  },
  modalContent: {
    background: "#fff",
    borderRadius: "16px",
    padding: "28px",
    width: "400px",
    maxWidth: "90vw",
  },
  input: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid #e2e8f0",
    fontSize: "14px",
    marginBottom: "12px",
    boxSizing: "border-box" as const,
    outline: "none",
    fontFamily: "inherit",
  },
  select: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid #e2e8f0",
    fontSize: "14px",
    marginBottom: "12px",
    boxSizing: "border-box" as const,
    background: "#fff",
    fontFamily: "inherit",
  },
  submitBtn: {
    width: "100%",
    padding: "12px",
    borderRadius: "10px",
    border: "none",
    background: "#6366f1",
    color: "#fff",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
  },
  loading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    fontSize: "18px",
    flexDirection: "column" as const,
    gap: "16px",
    color: "#64748b",
  },
};

/* ── Task Card ── */
function TaskCard({
  task,
  onStatusChange,
}: {
  task: Task;
  onStatusChange: (id: string, status: StatusColumn) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const pc = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.medium;
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done";
  const initials = task.assignee
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const nextStatus: Record<StatusColumn, StatusColumn> = {
    todo: "in_progress",
    in_progress: "done",
    done: "todo",
  };

  return (
    <div
      style={{ ...s.card, ...(hovered ? s.cardHover : {}) }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onStatusChange(task.id, nextStatus[task.status])}
      title={`Click to move to "${COLUMN_CONFIG[nextStatus[task.status]].title}"`}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
        <span style={s.priorityBadge(pc.bg, pc.text)}>
          <span style={s.priorityDot(pc.dot)} />
          {task.priority}
        </span>
        {task.dueDate && (
          <span style={s.dueDate(!!isOverdue)}>
            {isOverdue ? "⚠️ " : "📅 "}
            {task.dueDate}
          </span>
        )}
      </div>
      <div style={s.cardTitle}>{task.title}</div>
      <div style={s.cardDesc}>{task.description}</div>
      <div style={{ marginBottom: "8px" }}>
        {task.tags.map((tag) => (
          <span key={tag} style={s.tag}>
            {tag}
          </span>
        ))}
      </div>
      <div style={s.cardMeta}>
        <div style={s.assignee}>
          <div style={s.avatar(task.assignee)}>{initials}</div>
          {task.assignee}
        </div>
      </div>
    </div>
  );
}

/* ── Add Task Modal ── */
function AddTaskModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (task: { title: string; description: string; priority: string; assignee: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [assignee, setAssignee] = useState("");

  return (
    <div style={s.modal} onClick={onClose}>
      <div style={s.modalContent} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: "0 0 20px", color: "#1e293b", fontSize: "18px" }}>➕ New Task</h3>
        <input
          style={s.input}
          placeholder="Task title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />
        <textarea
          style={{ ...s.input, minHeight: "80px", resize: "vertical" }}
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <select style={s.select} value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="low">🟢 Low</option>
          <option value="medium">🟡 Medium</option>
          <option value="high">🟠 High</option>
          <option value="critical">🔴 Critical</option>
        </select>
        <input
          style={s.input}
          placeholder="Assignee name"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
        />
        <button
          style={s.submitBtn}
          onClick={() => {
            if (title.trim()) onAdd({ title, description, priority, assignee: assignee || "Unassigned" });
          }}
        >
          Create Task
        </button>
      </div>
    </div>
  );
}

/* ── Main Kanban View ── */
function KanbanView() {
  const [data, setData] = useState<TaskData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const appRef = useRef<App | null>(null);

  useEffect(() => {
    const app = new App({ name: "Task Manager", version: "1.0.0" }, {});
    appRef.current = app;

    app.ontoolresult = (result: { content: Array<{ type: string; text?: string; [key: string]: unknown }> }) => {
      try {
        const text = result.content?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text);
          if (parsed.tasks) {
            setData(parsed);
            setError(null);
          }
        }
      } catch {
        setError("Failed to parse task data");
      }
      setLoading(false);
    };

    app.connect().catch(() => setError("Failed to connect"));
  }, []);

  const refreshTasks = async () => {
    if (!appRef.current) return;
    setLoading(true);
    try {
      const result = await appRef.current.callServerTool({ name: "get-tasks", arguments: {} });
      const text = (result as { content: Array<{ type: string; text?: string; [key: string]: unknown }> }).content?.[0]?.text;
      if (text) setData(JSON.parse(text));
    } catch {
      setError("Refresh failed");
    }
    setLoading(false);
  };

  const handleStatusChange = async (taskId: string, newStatus: StatusColumn) => {
    if (!appRef.current || !data) return;
    // Optimistic update
    setData({
      ...data,
      tasks: data.tasks.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)),
    });
    try {
      await appRef.current.callServerTool({ name: "update-task-status", arguments: { taskId, status: newStatus } });
    } catch {
      // revert
      refreshTasks();
    }
  };

  const handleAddTask = async (task: {
    title: string;
    description: string;
    priority: string;
    assignee: string;
  }) => {
    if (!appRef.current) return;
    setShowModal(false);
    try {
      const result = await appRef.current.callServerTool({ name: "add-task", arguments: task });
      const text = (result as { content: Array<{ type: string; text?: string; [key: string]: unknown }> }).content?.[0]?.text;
      if (text && data) {
        const newTask = JSON.parse(text);
        setData({ ...data, tasks: [...data.tasks, newTask] });
      }
    } catch {
      setError("Failed to add task");
    }
  };

  if (loading) {
    return (
      <div style={s.container}>
        <div style={s.loading}>
          <div style={{ fontSize: "36px" }}>📋</div>
          <div>Loading tasks…</div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={s.container}>
        <div style={s.loading}>
          <div style={{ fontSize: "36px" }}>❌</div>
          <div>{error || "No data"}</div>
        </div>
      </div>
    );
  }

  const tasks = filter
    ? data.tasks.filter((t) => t.priority === filter)
    : data.tasks;

  const columns: StatusColumn[] = ["todo", "in_progress", "done"];

  return (
    <div style={s.container}>
      <style>{`* { box-sizing: border-box; } body { margin: 0; }`}</style>

      {/* Header */}
      <div style={s.header}>
        <div>
          <h1 style={s.projectName}>📋 {data.name}</h1>
          <div style={{ fontSize: "13px", color: "#94a3b8", marginTop: "2px" }}>
            {data.description}
          </div>
        </div>
        <div style={s.toolbar}>
          <button
            style={s.toolbarBtn}
            onClick={() => setShowModal(true)}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#6366f1";
              e.currentTarget.style.color = "#fff";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#fff";
              e.currentTarget.style.color = "#475569";
            }}
          >
            ➕ Add Task
          </button>
          <button style={s.toolbarBtn} onClick={refreshTasks}>
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={s.statsRow}>
        <div style={s.statBadge("#6366f1")}>📊 {data.stats?.total || data.tasks.length} Total</div>
        <div style={s.statBadge(COLUMN_CONFIG.todo.color)}>📋 {columns.reduce(() => 0, 0) || data.tasks.filter((t) => t.status === "todo").length} To Do</div>
        <div style={s.statBadge(COLUMN_CONFIG.in_progress.color)}>🔄 {data.tasks.filter((t) => t.status === "in_progress").length} In Progress</div>
        <div style={s.statBadge(COLUMN_CONFIG.done.color)}>✅ {data.tasks.filter((t) => t.status === "done").length} Done</div>
        <div style={{ flex: 1 }} />
        {/* Priority Filters */}
        {["critical", "high", "medium", "low"].map((p) => (
          <button
            key={p}
            style={{
              ...s.toolbarBtn,
              ...(filter === p ? s.filterActive : {}),
              fontSize: "12px",
              padding: "4px 10px",
            }}
            onClick={() => setFilter(filter === p ? null : p)}
          >
            <span style={s.priorityDot(PRIORITY_COLORS[p].dot)} />
            {p}
          </button>
        ))}
      </div>

      {/* Kanban Board */}
      <div style={s.board}>
        {columns.map((col) => {
          const cfg = COLUMN_CONFIG[col];
          const colTasks = tasks.filter((t) => t.status === col);
          return (
            <div key={col} style={s.column}>
              <div style={s.columnHeader(cfg.color, cfg.bg)}>
                <span style={s.columnTitle(cfg.color)}>
                  {cfg.icon} {cfg.title}
                </span>
                <span style={s.columnCount(cfg.color)}>{colTasks.length}</span>
              </div>
              <div style={s.columnBody}>
                {colTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onStatusChange={handleStatusChange}
                  />
                ))}
                {col === "todo" && (
                  <button
                    style={s.addBtn}
                    onClick={() => setShowModal(true)}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "#6366f1";
                      e.currentTarget.style.color = "#6366f1";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = "#cbd5e1";
                      e.currentTarget.style.color = "#94a3b8";
                    }}
                  >
                    + Add Task
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Task Modal */}
      {showModal && (
        <AddTaskModal
          onClose={() => setShowModal(false)}
          onAdd={handleAddTask}
        />
      )}
    </div>
  );
}

/* ── Mount ── */
const root = createRoot(document.getElementById("root")!);
root.render(<KanbanView />);
