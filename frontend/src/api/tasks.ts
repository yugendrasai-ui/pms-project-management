import { apiRequest } from "./client";
import type {
  ActivityEntry,
  PaginatedTasks,
  Task,
  TaskPriority,
  TaskStatus,
} from "./types";

export interface TaskQueryParams {
  search?: string;
  status?: TaskStatus | "";
  priority?: TaskPriority | "";
  page?: number;
  pageSize?: number;
}

function buildTaskQuery(params: TaskQueryParams): string {
  const sp = new URLSearchParams();
  if (params.search?.trim()) sp.set("search", params.search.trim());
  if (params.status) sp.set("status", params.status);
  if (params.priority) sp.set("priority", params.priority);
  if (params.page) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("page_size", String(params.pageSize));
  const str = sp.toString();
  return str ? `?${str}` : "";
}

export function fetchProjectTasks(projectId: string, params: TaskQueryParams): Promise<PaginatedTasks> {
  return apiRequest<PaginatedTasks>(`/projects/${projectId}/tasks${buildTaskQuery(params)}`);
}

export function fetchTask(taskId: string): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}`);
}

export function fetchTaskActivity(taskId: string): Promise<ActivityEntry[]> {
  return apiRequest<ActivityEntry[]>(`/tasks/${taskId}/activity`);
}

export function createTask(
  projectId: string,
  input: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    due_date: string | null;
    assignee_id: string | null;
  },
): Promise<Task> {
  return apiRequest<Task>(`/projects/${projectId}/tasks`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTask(
  taskId: string,
  input: {
    title?: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    due_date?: string | null;
    clear_due_date?: boolean;
    assignee_id?: string | null;
    clear_assignee?: boolean;
  },
): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteTask(taskId: string): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(`/tasks/${taskId}`, {
    method: "DELETE",
  });
}
