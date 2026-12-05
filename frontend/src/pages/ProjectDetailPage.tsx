import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  addProjectMember,
  deleteProject,
  fetchProject,
  removeProjectMember,
  updateProject,
} from "../api/projects";
import { createTask, deleteTask, fetchProjectTasks, reassignTask, updateTask } from "../api/tasks";
import {
  formatTaskStatus,
  type PaginatedTasks,
  type Project,
  type ProjectStatus,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from "../api/types";
import { AppShell } from "../components/AppShell";
import { Avatar } from "../components/Avatar";
import {
  IconBoard,
  IconCalendar,
  IconGrip,
  IconList,
  IconPlay,
  IconPlus,
  IconSearch,
  IconStop,
} from "../components/Icons";
import { ProjectModal } from "../components/ProjectModal";
import { ReassignTaskModal } from "../components/ReassignTaskModal";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { StopTaskModal } from "../components/StopTaskModal";
import { TaskModal } from "../components/TaskModal";
import { useToast } from "../context/ToastContext";

const STATUSES: TaskStatus[] = ["Todo", "In Progress", "Completed"];

function priorityClass(priority: TaskPriority): string {
  if (priority === "High") return "tag tag-high";
  if (priority === "Medium") return "tag tag-medium";
  return "tag tag-low";
}

function statusClass(status: TaskStatus): string {
  if (status === "Completed") return "tag tag-completed";
  if (status === "In Progress") return "tag tag-progress";
  return "tag tag-todo";
}

function columnClass(status: TaskStatus): string {
  if (status === "In Progress") return "col-progress";
  if (status === "Completed") return "col-completed";
  return "";
}

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [tasksPage, setTasksPage] = useState<PaginatedTasks | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "">("");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<"board" | "table">("board");

  const [memberEmail, setMemberEmail] = useState("");
  const [addingMember, setAddingMember] = useState(false);

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [stopTarget, setStopTarget] = useState<Task | null>(null);
  const [reassignTarget, setReassignTarget] = useState<Task | null>(null);
  const [stopBusy, setStopBusy] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const loadAll = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const [proj, taskData] = await Promise.all([
        fetchProject(projectId),
        fetchProjectTasks(projectId, {
          search,
          status: statusFilter,
          priority: priorityFilter,
          page: viewMode === "board" ? 1 : page,
          pageSize: viewMode === "board" ? 100 : 8,
        }),
      ]);
      setProject(proj);
      setTasksPage(taskData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load project.");
    } finally {
      setLoading(false);
    }
  }, [projectId, search, statusFilter, priorityFilter, page, viewMode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUpdateProject = async (values: {
    key: string;
    name: string;
    description: string;
    status: ProjectStatus;
  }) => {
    if (!project) return;
    await updateProject(project.id, {
      name: values.name,
      description: values.description,
      status: values.status,
    });
    pushToast({ kind: "success", title: "Project updated" });
    await loadAll();
  };

  const handleDeleteProject = async () => {
    if (!project) return;
    if (!canDeleteProject) {
      pushToast({
        kind: "error",
        title: "Action not allowed",
        detail: `Only the project owner (${ownerName}) can delete this project.`,
      });
      return;
    }
    if (!window.confirm(`Delete project ${project.key} (${project.name}) and all of its tasks?`)) {
      return;
    }
    try {
      await deleteProject(project.id);
      pushToast({ kind: "success", title: `Deleted project ${project.key}` });
      navigate("/projects");
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Delete blocked",
        detail: err instanceof Error ? err.message : "Unable to delete project.",
      });
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !memberEmail.trim()) return;
    setAddingMember(true);
    try {
      const updated = await addProjectMember(project.id, memberEmail.trim());
      setProject(updated);
      setMemberEmail("");
      pushToast({ kind: "success", title: "Member added", detail: "Project membership updated." });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Could not add member",
        detail: err instanceof Error ? err.message : "Failed to add member.",
      });
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (userId: string, fullName: string) => {
    if (!project) return;
    try {
      const updated = await removeProjectMember(project.id, userId);
      setProject(updated);
      pushToast({ kind: "info", title: `Removed ${fullName}` });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Removal failed",
        detail: err instanceof Error ? err.message : "Could not remove member.",
      });
    }
  };

  const handleCreateTask = async (values: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    due_date: string | null;
    assignee_ids: string[];
  }) => {
    if (!project) return;
    const created = await createTask(project.id, values);
    pushToast({ kind: "success", title: `Created ${created.task_key}`, detail: created.title });
    await loadAll();
  };

  const handleReassignTask = async (
    task: Task,
    values: { assignee_ids: string[]; remarks: string; reset_to_todo: boolean },
  ) => {
    const updated = await reassignTask(task.id, values);
    pushToast({
      kind: "success",
      title: `Reassigned ${updated.task_key}`,
      detail: updated.assignee_name ? `Assigned to ${updated.assignee_name}` : undefined,
    });
    await loadAll();
  };

  const handleStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    if (task.status === nextStatus) return;
    try {
      await updateTask(task.id, { status: nextStatus });
      pushToast({ kind: "success", title: `${task.task_key} moved to ${nextStatus}` });
      await loadAll();
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Action not allowed",
        detail: err instanceof Error ? err.message : "Could not update task status.",
      });
    }
  };

  const handleConfirmStop = async (target: Task) => {
    setStopBusy(true);
    try {
      await handleStatusChange(target, "Completed");
      setStopTarget(null);
    } finally {
      setStopBusy(false);
    }
  };

  const handleDeleteTask = async (task: Task) => {
    try {
      await deleteTask(task.id);
      pushToast({ kind: "info", title: `Deleted ${task.task_key}` });
      await loadAll();
    } catch {
      pushToast({
        kind: "error",
        title: "Cannot delete task",
        detail: `Only the project owner (${ownerName}) can delete a task, and only while its status is Todo.`,
      });
    }
  };

  if (loading && !project) {
    return (
      <AppShell title="Project Details" sectionLabel="Projects" backFallback="/projects">
        <LoadingState label="Loading project workspace..." />
      </AppShell>
    );
  }

  if (error && !project) {
    return (
      <AppShell title="Project Details" sectionLabel="Projects" backFallback="/projects">
        <ErrorState message={error} onRetry={loadAll} />
      </AppShell>
    );
  }

  if (!project) return null;

  const canUpdateProject = Boolean(project.permissions["project:update"]?.allowed);
  const canDeleteProject = Boolean(project.permissions["project:delete"]?.allowed);
  const canManageMembers = Boolean(project.permissions["project:manage_members"]?.allowed);
  const canCreateTask = Boolean(project.permissions["task:create"]?.allowed);
  const ownerMember = project.members.find((m) => m.user_id === project.owner_id);
  const ownerName = ownerMember?.full_name || "Project owner";

  return (
    <AppShell
      title={`${project.key}: ${project.name}`}
      subtitle={project.description || "No description provided for this project."}
      sectionLabel={`Projects / ${project.key}`}
      backFallback="/projects"
      actions={
        <>
          {canCreateTask && (
            <button type="button" className="btn btn-primary" onClick={() => setTaskModalOpen(true)}>
              <IconPlus />
              <span>New task</span>
            </button>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (!canUpdateProject) {
                pushToast({
                  kind: "error",
                  title: "Action not allowed",
                  detail: `Only the project owner (${ownerName}) can edit project details.`,
                });
                return;
              }
              setEditProjectOpen(true);
            }}
          >
            Edit project
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleDeleteProject}
          >
            Delete project
          </button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {/* Compact Team Bar */}
        <section className="panel" aria-label="Project team" style={{ padding: "0.95rem 1.15rem" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
              marginBottom: "0.65rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
              <h2 style={{ fontSize: "0.95rem" }}>Team ({project.members.length})</h2>
              <span className="field-hint">Owner: {ownerName}</span>
              <span className={`tag ${project.status === "Active" ? "tag-progress" : "tag-todo"}`}>
                {project.status}
              </span>
            </div>

            {canManageMembers && (
              <form onSubmit={handleAddMember} style={{ display: "flex", gap: "0.45rem", flex: "0 1 320px" }}>
                <label htmlFor="add-member-email" className="skip-link">
                  Member email
                </label>
                <input
                  id="add-member-email"
                  type="email"
                  className="input"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="Add teammate by email..."
                  style={{ minHeight: "36px", fontSize: "0.84rem" }}
                  required
                />
                <button type="submit" className="btn btn-sm btn-secondary" disabled={addingMember}>
                  {addingMember ? "Adding..." : "Add"}
                </button>
              </form>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
            {project.members.map((member) => {
              const isOwner = member.user_id === project.owner_id;
              return (
                <div
                  key={member.user_id}
                  title={member.email}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    padding: "0.24rem 0.5rem",
                    borderRadius: "8px",
                    background: "var(--bg-card-white)",
                    border: "1px solid var(--border-hairline)",
                    fontSize: "0.8rem",
                  }}
                >
                  <Avatar name={member.full_name} size={20} />
                  <span style={{ fontWeight: 500 }}>{member.full_name}</span>
                  {isOwner && (
                    <span className="tag tag-completed" style={{ padding: "0.08rem 0.38rem", fontSize: "0.68rem" }}>
                      Owner
                    </span>
                  )}
                  {canManageMembers && !isOwner && (
                    <button
                      type="button"
                      aria-label={`Remove ${member.full_name}`}
                      onClick={() => handleRemoveMember(member.user_id, member.full_name)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "var(--danger-text)",
                        fontWeight: 700,
                        padding: "0 0.2rem",
                        lineHeight: 1,
                        fontSize: "0.9rem",
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Task Controls */}
        <section className="toolbar-row" aria-label="Task controls and view switcher">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", flex: "1 1 540px" }}>
              <label htmlFor="task-search" className="skip-link">
                Search tasks
              </label>
              <div className="search-field" style={{ flex: "1 1 220px" }}>
                <span className="search-field-icon">
                  <IconSearch />
                </span>
                <input
                  id="task-search"
                  type="search"
                  className="input"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search tasks by title, description, or key..."
                />
              </div>

              <label htmlFor="task-filter-status" className="skip-link">
                Filter by status
              </label>
              <select
                id="task-filter-status"
                className="select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as TaskStatus | "");
                  setPage(1);
                }}
                style={{ width: "auto", minWidth: "145px" }}
              >
                <option value="">All statuses</option>
                <option value="Todo">Yet to Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>

              <label htmlFor="task-filter-priority" className="skip-link">
                Filter by priority
              </label>
              <select
                id="task-filter-priority"
                className="select"
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value as TaskPriority | "");
                  setPage(1);
                }}
                style={{ width: "auto", minWidth: "145px" }}
              >
                <option value="">All priorities</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div role="tablist" aria-label="Task view mode" style={{ display: "flex", gap: "0.35rem" }}>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "board"}
                className={`btn btn-sm ${viewMode === "board" ? "btn-secondary" : ""}`}
                onClick={() => setViewMode("board")}
              >
                <IconBoard />
                <span>Board view</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "table"}
                className={`btn btn-sm ${viewMode === "table" ? "btn-secondary" : ""}`}
                onClick={() => {
                  setPage(1);
                  setViewMode("table");
                }}
              >
                <IconList />
                <span>Paginated list</span>
              </button>
            </div>
        </section>

        {/* Task Listing / Board */}
        {loading && <LoadingState label="Refreshing tasks..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadAll} />}

        {!loading && !error && tasksPage && tasksPage.items.length === 0 && (
          <EmptyState
            title="No tasks found"
            description="Adjust your search or filters, or create a new task in this project."
            action={
              canCreateTask ? (
                <button type="button" className="btn btn-primary" onClick={() => setTaskModalOpen(true)}>
                  Create task
                </button>
              ) : undefined
            }
          />
        )}

        {!loading && !error && tasksPage && tasksPage.items.length > 0 && viewMode === "board" && (
          <div className="kanban-grid" aria-label="Kanban task board">
            {STATUSES.map((colStatus) => {
              const colTasks = tasksPage.items.filter((t) => t.status === colStatus);
              return (
                <section
                  key={colStatus}
                  className={`kanban-col ${columnClass(colStatus)} ${dragOverCol === colStatus ? "drag-over" : ""}`}
                  aria-label={`${colStatus} column`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(colStatus);
                  }}
                  onDragLeave={() => setDragOverCol(null)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setDragOverCol(null);
                    if (!draggedTaskId) return;
                    const target = tasksPage.items.find((t) => t.id === draggedTaskId);
                    setDraggedTaskId(null);
                    if (target) {
                      await handleStatusChange(target, colStatus);
                    }
                  }}
                >
                  <div className="kanban-col-header">
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span
                        className="tag-dot"
                        style={{
                          width: "9px",
                          height: "9px",
                          color:
                            colStatus === "Completed"
                              ? "var(--status-done-text)"
                              : colStatus === "In Progress"
                                ? "var(--prio-med-text)"
                                : "var(--status-todo-text)",
                        }}
                      />
                      <h3>{formatTaskStatus(colStatus)}</h3>
                    </div>
                    <span className="tag tabular">{colTasks.length}</span>
                  </div>

                  {colTasks.map((task) => {
                    const canUpdate = Boolean(task.permissions["task:update"]?.allowed);
                    const canReassign = Boolean(task.permissions["task:reassign"]?.allowed);
                    return (
                      <article
                        key={task.id}
                        className="kanban-card"
                        draggable={canUpdate}
                        onDragStart={() => setDraggedTaskId(task.id)}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverCol(null);
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem" }}>
                          <span
                            className="mono"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                              fontSize: "0.75rem",
                              color: "var(--text-secondary)",
                            }}
                          >
                            {canUpdate && <IconGrip size={13} />}
                            {task.task_key}
                          </span>
                          <span className={priorityClass(task.priority)}>
                            <span className="tag-dot" />
                            {task.priority}
                          </span>
                        </div>

                        <Link
                          to={`/tasks/${task.id}`}
                          style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.95rem", lineHeight: 1.35 }}
                        >
                          {task.title}
                        </Link>

                        {task.due_date && (
                          <div
                            className="field-hint tabular"
                            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.78rem" }}
                          >
                            <IconCalendar size={13} />
                            <span>Due {task.due_date}</span>
                          </div>
                        )}

                        {task.reassignment_remarks && (
                          <div className="task-remark-note">
                            Remarks: {task.reassignment_remarks}
                          </div>
                        )}

                        <div className="kanban-card-footer" style={{ flexWrap: "wrap" }}>
                          <div className="field-hint" style={{ display: "flex", alignItems: "center", gap: "0.35rem", minWidth: 0 }}>
                            {task.assignees.length > 0 ? (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.2rem", flexShrink: 0 }}>
                                {task.assignees.slice(0, 2).map((a) => (
                                  <Avatar key={a.user_id} name={a.full_name} size={22} />
                                ))}
                              </span>
                            ) : task.assignee_name ? (
                              <Avatar name={task.assignee_name} size={22} />
                            ) : null}
                            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {task.assignee_name || "Unassigned"}
                            </span>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                            {canUpdate && task.status === "Todo" && (
                              <button
                                type="button"
                                className="btn btn-xs btn-secondary"
                                title="Start working on task"
                                aria-label={`Start ${task.task_key}`}
                                onClick={() => void handleStatusChange(task, "In Progress")}
                              >
                                <IconPlay size={11} />
                                <span>Start</span>
                              </button>
                            )}
                            {canUpdate && task.status === "In Progress" && (
                              <button
                                type="button"
                                className="btn btn-xs btn-primary"
                                title="Stop task and mark Completed"
                                aria-label={`Stop ${task.task_key}`}
                                onClick={() => setStopTarget(task)}
                              >
                                <IconStop size={11} />
                                <span>Stop</span>
                              </button>
                            )}
                            {canReassign && (
                              <button
                                type="button"
                                className="btn btn-xs"
                                title="Reassign task with remarks"
                                aria-label={`Reassign ${task.task_key}`}
                                onClick={() => setReassignTarget(task)}
                              >
                                Reassign
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </section>
              );
            })}
          </div>
        )}

        {!loading && !error && tasksPage && tasksPage.items.length > 0 && viewMode === "table" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Assignee</th>
                    <th>Due Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tasksPage.items.map((task) => {
                    const canUpdate = Boolean(task.permissions["task:update"]?.allowed);
                    const canReassign = Boolean(task.permissions["task:reassign"]?.allowed);
                    return (
                      <tr key={task.id}>
                        <td className="mono">{task.task_key}</td>
                        <td>
                          <Link to={`/tasks/${task.id}`} style={{ fontWeight: 600 }}>
                            {task.title}
                          </Link>
                        </td>
                        <td>
                          <span className={statusClass(task.status)}>{formatTaskStatus(task.status)}</span>
                        </td>
                        <td>
                          <span className={priorityClass(task.priority)}>
                            <span className="tag-dot" />
                            {task.priority}
                          </span>
                        </td>
                        <td>{task.assignee_name || "Unassigned"}</td>
                        <td className="tabular">{task.due_date || "Not set"}</td>
                        <td>
                          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                            {canUpdate && task.status === "Todo" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-secondary"
                                onClick={() => void handleStatusChange(task, "In Progress")}
                              >
                                <IconPlay size={12} />
                                <span>Start</span>
                              </button>
                            )}
                            {canUpdate && task.status === "In Progress" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() => setStopTarget(task)}
                              >
                                <IconStop size={12} />
                                <span>Stop</span>
                              </button>
                            )}
                            {canReassign && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => setReassignTarget(task)}
                              >
                                Reassign
                              </button>
                            )}
                            <Link to={`/tasks/${task.id}`} className="btn btn-sm">
                              Inspect
                            </Link>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => handleDeleteTask(task)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.75rem",
              }}
            >
              <span className="field-hint tabular">
                Page {tasksPage.page} of {tasksPage.total_pages} ({tasksPage.total} total tasks)
              </span>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={tasksPage.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={tasksPage.page >= tasksPage.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <ProjectModal
        open={editProjectOpen}
        mode="edit"
        initial={project}
        onClose={() => setEditProjectOpen(false)}
        onSubmit={handleUpdateProject}
      />

      <TaskModal
        open={taskModalOpen}
        mode="create"
        members={project.members}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleCreateTask}
      />

      <StopTaskModal
        task={stopTarget}
        busy={stopBusy}
        onClose={() => setStopTarget(null)}
        onConfirm={handleConfirmStop}
      />

      <ReassignTaskModal
        task={reassignTarget}
        members={project.members}
        onClose={() => setReassignTarget(null)}
        onSubmit={handleReassignTask}
      />
    </AppShell>
  );
}
