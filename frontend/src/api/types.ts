export type ProjectStatus = "Active" | "Archived";
export type TaskStatus = "Todo" | "In Progress" | "Completed";
export type TaskPriority = "Low" | "Medium" | "High";

export interface User {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
}

export interface AuthPayload {
  user: User;
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface PolicyDecision {
  allowed: boolean;
  action: string;
  rule_id: string;
  reason: string;
}

export interface Member {
  user_id: string;
  full_name: string;
  email: string;
  joined_at: string;
}

export interface Project {
  id: string;
  key: string;
  name: string;
  description: string;
  status: ProjectStatus;
  owner_id: string;
  created_at: string;
  updated_at: string;
  member_ids: string[];
  members: Member[];
  task_count: number;
  completed_task_count: number;
  permissions: Record<string, PolicyDecision>;
}

export interface TaskAssignee {
  user_id: string;
  full_name: string;
  email: string;
}

export function formatTaskStatus(status: TaskStatus): string {
  return status === "Todo" ? "Yet to Do" : status;
}

export interface Task {
  id: string;
  task_key: string;
  project_id: string;
  project_name: string;
  project_owner_id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  assignee_ids: string[];
  assignees: TaskAssignee[];
  reassignment_remarks: string;
  created_by: string;
  creator_name: string;
  has_assignee: boolean;
  has_required_info: boolean;
  created_at: string;
  updated_at: string;
  permissions: Record<string, PolicyDecision>;
}

export interface PaginatedTasks {
  items: Task[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ActivityEntry {
  id: string;
  project_id: string | null;
  task_id: string | null;
  actor_id: string;
  actor_name: string;
  action: string;
  summary: string;
  created_at: string;
}

export interface DashboardSummary {
  total_projects: number;
  active_projects: number;
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  status_counts: Record<string, number>;
  priority_counts: Record<string, number>;
  recent_projects: Project[];
  upcoming_tasks: Task[];
  recent_activity: ActivityEntry[];
}

export interface PolicyRule {
  id: string;
  action: string;
  resource_type: string;
  effect: string;
  description: string;
  deny_reason: string;
  condition: Record<string, unknown>;
}

export interface PolicySet {
  version: string;
  model: string;
  description: string;
  policies: PolicyRule[];
}

export interface AppNotification {
  id: string;
  user_id: string;
  actor_id: string;
  actor_name: string;
  project_id: string | null;
  task_id: string | null;
  title: string;
  message: string;
  priority: TaskPriority;
  is_read: boolean;
  created_at: string;
}

export interface NotificationFeed {
  items: AppNotification[];
  unread_count: number;
}
