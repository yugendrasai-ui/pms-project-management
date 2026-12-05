import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fetchProject } from "../api/projects";
import { deleteTask, fetchTask, fetchTaskActivity, updateTask } from "../api/tasks";
import type { ActivityEntry, Project, Task, TaskPriority, TaskStatus } from "../api/types";
import { AppShell } from "../components/AppShell";
import { IconPlay, IconStop } from "../components/Icons";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { StopTaskModal } from "../components/StopTaskModal";
import { useToast } from "../context/ToastContext";

export function TaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [task, setTask] = useState<Task | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("Todo");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [dueDate, setDueDate] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [saving, setSaving] = useState(false);
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [stopBusy, setStopBusy] = useState(false);

  const load = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    setError(null);
    try {
      const [taskData, act] = await Promise.all([fetchTask(taskId), fetchTaskActivity(taskId)]);
      const proj = await fetchProject(taskData.project_id);
      setTask(taskData);
      setProject(proj);
      setActivity(act);

      setTitle(taskData.title);
      setDescription(taskData.description);
      setStatus(taskData.status);
      setPriority(taskData.priority);
      setDueDate(taskData.due_date || "");
      setAssigneeId(taskData.assignee_id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load task.");
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    setSaving(true);
    try {
      await updateTask(task.id, {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        due_date: dueDate || null,
        clear_due_date: !dueDate,
        assignee_id: assigneeId || null,
        clear_assignee: !assigneeId,
      });
      pushToast({ kind: "success", title: `Saved ${task.task_key}` });
      await load();
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Action not allowed",
        detail: err instanceof Error ? err.message : "Could not update task.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (nextStatus: TaskStatus) => {
    if (!task || task.status === nextStatus) return;
    setStopBusy(true);
    try {
      await updateTask(task.id, { status: nextStatus });
      pushToast({ kind: "success", title: `${task.task_key} moved to ${nextStatus}` });
      setStopModalOpen(false);
      await load();
    } catch (err) {
      setStopModalOpen(false);
      pushToast({
        kind: "error",
        title: "Action not allowed",
        detail: err instanceof Error ? err.message : "Could not update task status.",
      });
    } finally {
      setStopBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!task || !project) return;
    const ownerName =
      project.members.find((m) => m.user_id === task.project_owner_id)?.full_name || "the project owner";
    try {
      await deleteTask(task.id);
      pushToast({ kind: "info", title: `Deleted ${task.task_key}` });
      navigate(`/projects/${task.project_id}`);
    } catch {
      pushToast({
        kind: "error",
        title: "Cannot delete task",
        detail: `Only the project owner (${ownerName}) can delete this task, and only while its status is Todo.`,
      });
    }
  };

  if (loading && !task) {
    return (
      <AppShell title="Task Details" sectionLabel="Tasks" backFallback="/projects">
        <LoadingState label="Loading task details..." />
      </AppShell>
    );
  }

  if (error && !task) {
    return (
      <AppShell title="Task Details" sectionLabel="Tasks" backFallback="/projects">
        <ErrorState message={error} onRetry={load} />
      </AppShell>
    );
  }

  if (!task || !project) return null;

  const canUpdateTask = Boolean(task.permissions["task:update"]?.allowed);

  return (
    <AppShell
      title={`${task.task_key}: ${task.title}`}
      subtitle={`Project: ${task.project_name} | Created by ${task.creator_name}`}
      sectionLabel={`Tasks / ${task.task_key}`}
      backFallback={`/projects/${task.project_id}`}
      actions={
        <>
          {task.status === "Todo" && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!canUpdateTask || stopBusy}
              onClick={() => void handleQuickStatus("In Progress")}
            >
              <IconPlay size={14} />
              <span>Start task</span>
            </button>
          )}
          {task.status === "In Progress" && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canUpdateTask || stopBusy}
              onClick={() => setStopModalOpen(true)}
            >
              <IconStop size={14} />
              <span>Stop task</span>
            </button>
          )}
          <Link to={`/projects/${task.project_id}`} className="btn">
            Back to project
          </Link>
          <button type="button" className="btn btn-danger" onClick={handleDelete}>
            Delete task
          </button>
        </>
      }
    >
      <div className="dashboard-grid">
        <section className="panel" aria-label="Task specification form">
          <div className="panel-header">
            <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
              <h2>Task Specification</h2>
              <span
                className={`tag ${
                  priority === "High" ? "tag-high" : priority === "Medium" ? "tag-medium" : "tag-low"
                }`}
              >
                <span className="tag-dot" />
                {priority}
              </span>
              <span
                className={`tag ${
                  status === "Completed" ? "tag-completed" : status === "In Progress" ? "tag-progress" : "tag-todo"
                }`}
              >
                {status}
              </span>
            </div>
            <span className="field-hint">
              {task.assignee_name ? `Assigned to ${task.assignee_name}` : "Unassigned"}
            </span>
          </div>

          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div className="field">
              <label className="field-label" htmlFor="detail-title">
                Title
              </label>
              <input
                id="detail-title"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="detail-desc">
                Description
              </label>
              <textarea
                id="detail-desc"
                className="textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div className="field">
                <label className="field-label" htmlFor="detail-status">
                  Status
                </label>
                <select
                  id="detail-status"
                  className="select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                >
                  <option value="Todo">Todo</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="detail-priority">
                  Priority
                </label>
                <select
                  id="detail-priority"
                  className="select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div className="field">
                <label className="field-label" htmlFor="detail-assignee">
                  Assignee
                </label>
                <select
                  id="detail-assignee"
                  className="select"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {project.members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="detail-due">
                  Due date
                </label>
                <input
                  id="detail-due"
                  type="date"
                  className="input"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </section>

        <section className="panel" aria-label="Task audit trail">
          <h2 style={{ marginBottom: "0.75rem" }}>Task Audit Trail</h2>
          {activity.length === 0 ? (
            <EmptyState title="No events yet" description="Task updates will be logged here." />
          ) : (
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "0.7rem" }}>
              {activity.map((entry) => (
                <li key={entry.id} style={{ borderLeft: "2px solid var(--border-strong)", paddingLeft: "0.75rem" }}>
                  <div style={{ fontSize: "0.875rem", fontWeight: 500 }}>{entry.summary}</div>
                  <div className="field-hint">
                    {entry.actor_name} on <span className="tabular">{new Date(entry.created_at).toLocaleString()}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <StopTaskModal
        task={stopModalOpen ? task : null}
        busy={stopBusy}
        onClose={() => setStopModalOpen(false)}
        onConfirm={async () => handleQuickStatus("Completed")}
      />
    </AppShell>
  );
}
