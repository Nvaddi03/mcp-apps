// In-memory Task Manager data store

export interface Task {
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

export interface Project {
  name: string;
  description: string;
  tasks: Task[];
}

let nextId = 100;

const PROJECTS: Record<string, Project> = {
  default: {
    name: "My Project",
    description: "Default project for task management",
    tasks: [
      {
        id: "1",
        title: "Design new landing page",
        description: "Create wireframes and high-fidelity mockups for the new landing page redesign",
        status: "in_progress",
        priority: "high",
        assignee: "Alice Chen",
        dueDate: "2025-02-10",
        tags: ["design", "frontend"],
        createdAt: "2025-01-15T09:00:00Z",
        updatedAt: "2025-01-28T14:30:00Z",
      },
      {
        id: "2",
        title: "Implement auth API",
        description: "Build OAuth2 authentication endpoints with JWT tokens",
        status: "done",
        priority: "critical",
        assignee: "Bob Kumar",
        dueDate: "2025-01-25",
        tags: ["backend", "security"],
        createdAt: "2025-01-10T10:00:00Z",
        updatedAt: "2025-01-24T16:00:00Z",
      },
      {
        id: "3",
        title: "Write unit tests for payment module",
        description: "Add comprehensive test coverage for the Stripe payment integration",
        status: "todo",
        priority: "high",
        assignee: "Carol Zhang",
        dueDate: "2025-02-15",
        tags: ["testing", "payments"],
        createdAt: "2025-01-20T11:00:00Z",
        updatedAt: "2025-01-20T11:00:00Z",
      },
      {
        id: "4",
        title: "Update README documentation",
        description: "Refresh installation and setup instructions in the README",
        status: "todo",
        priority: "low",
        assignee: "David Lee",
        dueDate: "2025-02-20",
        tags: ["docs"],
        createdAt: "2025-01-22T08:00:00Z",
        updatedAt: "2025-01-22T08:00:00Z",
      },
      {
        id: "5",
        title: "Performance optimization for dashboard",
        description: "Reduce bundle size and optimize React rendering for the analytics dashboard",
        status: "in_progress",
        priority: "medium",
        assignee: "Alice Chen",
        dueDate: "2025-02-05",
        tags: ["frontend", "performance"],
        createdAt: "2025-01-18T13:00:00Z",
        updatedAt: "2025-01-30T09:15:00Z",
      },
      {
        id: "6",
        title: "Set up CI/CD pipeline",
        description: "Configure GitHub Actions for automated testing and deployment",
        status: "done",
        priority: "high",
        assignee: "Bob Kumar",
        dueDate: "2025-01-20",
        tags: ["devops"],
        createdAt: "2025-01-08T07:00:00Z",
        updatedAt: "2025-01-19T17:00:00Z",
      },
      {
        id: "7",
        title: "Database migration script",
        description: "Write migration scripts for PostgreSQL schema v2 changes",
        status: "todo",
        priority: "critical",
        assignee: "Carol Zhang",
        dueDate: "2025-02-01",
        tags: ["backend", "database"],
        createdAt: "2025-01-25T14:00:00Z",
        updatedAt: "2025-01-25T14:00:00Z",
      },
      {
        id: "8",
        title: "Mobile responsive fixes",
        description: "Fix layout issues on iPhone SE and iPad Mini screens",
        status: "in_progress",
        priority: "medium",
        assignee: "David Lee",
        dueDate: "2025-02-08",
        tags: ["frontend", "mobile"],
        createdAt: "2025-01-26T10:00:00Z",
        updatedAt: "2025-01-29T11:30:00Z",
      },
    ],
  },
};

export function getTasks(projectId = "default"): Project | null {
  return PROJECTS[projectId] || null;
}

export function getTaskById(taskId: string, projectId = "default"): Task | null {
  const project = PROJECTS[projectId];
  if (!project) return null;
  return project.tasks.find((t) => t.id === taskId) || null;
}

export function addTask(
  task: Omit<Task, "id" | "createdAt" | "updatedAt">,
  projectId = "default"
): Task | null {
  const project = PROJECTS[projectId];
  if (!project) return null;
  const now = new Date().toISOString();
  const newTask: Task = {
    ...task,
    id: String(nextId++),
    createdAt: now,
    updatedAt: now,
  };
  project.tasks.push(newTask);
  return newTask;
}

export function updateTaskStatus(
  taskId: string,
  status: Task["status"],
  projectId = "default"
): Task | null {
  const project = PROJECTS[projectId];
  if (!project) return null;
  const task = project.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  task.status = status;
  task.updatedAt = new Date().toISOString();
  return task;
}

export function getTaskStats(projectId = "default") {
  const project = PROJECTS[projectId];
  if (!project) return null;
  const tasks = project.tasks;
  return {
    total: tasks.length,
    todo: tasks.filter((t) => t.status === "todo").length,
    inProgress: tasks.filter((t) => t.status === "in_progress").length,
    done: tasks.filter((t) => t.status === "done").length,
    byPriority: {
      critical: tasks.filter((t) => t.priority === "critical").length,
      high: tasks.filter((t) => t.priority === "high").length,
      medium: tasks.filter((t) => t.priority === "medium").length,
      low: tasks.filter((t) => t.priority === "low").length,
    },
    byAssignee: tasks.reduce(
      (acc, t) => {
        acc[t.assignee] = (acc[t.assignee] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    ),
  };
}
