import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fetchProject } from "../api/projects";
import { deleteTask, fetchTask, fetchTaskActivity, reassignTask, updateTask } from "../api/tasks";
import { formatTaskStatus, type ActivityEntry, type Project, type Task, type TaskPriority, type TaskStatus } from "../api/types";
import { AppShell } from "../components/AppShell";
import { IconPlay, IconStop } from "../components/Icons";
import { ReassignTaskModal } from "../components/ReassignTaskModal";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { StopTaskModal } from "../components/StopTaskModal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export function TaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { pushToast } = useToast();

  const [task, setTask] = useState<Task | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [dueDate, setDueDate] = useState("");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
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
      setPriority(taskData.priority);
      setDueDate(taskData.due_date || "");
      const initialIds =
        taskData.assignee_ids && taskData.assignee_ids.length > 0
          ? taskData.assignee_ids
          : taskData.assignee_id
            ? [taskData.assignee_id]
            : [];
      setAssigneeIds(initialIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load task.");
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    load();
  }, [load]);

  const canUpdateTask = Boolean(task?.permissions["task:update"]?.allowed);
  const canReassignTask = Boolean(task?.permissions["task:reassign"]?.allowed);
  const isCreator = Boolean(user && task && user.id === task.created_by);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    setSaving(true);
    try {
      await updateTask(task.id, {
        title: title.trim(),
        description: description.trim(),
        priority,
        due_date: dueDate || null,
        clear_due_date: !dueDate,
        ...(canReassignTask
          ? {
              assignee_ids: assigneeIds,
              clear_assignee: assigneeIds.length === 0,
            }
          : {}),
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
      pushToast({ kind: "success", title: `${task.task_key} moved to ${formatTaskStatus(nextStatus)}` });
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

  const handleReassign = async (
    target: Task,
    values: { assignee_ids: string[]; remarks: string; reset_to_todo: boolean },
  ) => {
    const updated = await reassignTask(target.id, values);
    pushToast({
      kind: "success",
      title: `Reassigned ${updated.task_key}`,
      detail: updated.assignee_name ? `Assigned to ${updated.assignee_name}` : undefined,
    });
    await load();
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

  return (
    <AppShell
      title={`${task.task_key}: ${task.title}`}
      subtitle={`Project: ${task.project_name} | Created by ${task.creator_name}`}
      sectionLabel={`Tasks / ${task.task_key}`}
      backFallback={`/projects/${task.project_id}`}
      actions={
        <>
          {canUpdateTask && task.status === "Todo" && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={stopBusy}
              onClick={() => void handleQuickStatus("In Progress")}
            >
              <IconPlay size={14} />
              <span>Start task</span>
            </button>
          )}
          {canUpdateTask && task.status === "In Progress" && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={stopBusy}
              onClick={() => setStopModalOpen(true)}
            >
              <IconStop size={14} />
              <span>Stop task</span>
            </button>
          )}
          {canReassignTask && (
            <button type="button" className="btn" onClick={() => setReassignModalOpen(true)}>
              Reassign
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
                  task.status === "Completed" ? "tag-completed" : task.status === "In Progress" ? "tag-progress" : "tag-todo"
                }`}
              >
                {formatTaskStatus(task.status)}
              </span>
            </div>
            <span className="field-hint">
              {task.assignee_name ? `Assigned to ${task.assignee_name}` : "Unassigned"}
            </span>
          </div>

          {task.reassignment_remarks && (
            <div className="task-remark-note" style={{ marginBottom: "0.9rem" }}>
              <strong>Latest Reassignment Remarks:</strong> {task.reassignment_remarks}
            </div>
          )}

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
                disabled={!isCreator}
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
                disabled={!isCreator}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div className="field">
                <span className="field-label">Workflow Status</span>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minHeight: "40px" }}>
                  <span
                    className={`tag ${
                      task.status === "Completed"
                        ? "tag-completed"
                        : task.status === "In Progress"
                          ? "tag-progress"
                          : "tag-todo"
                    }`}
                  >
                    {formatTaskStatus(task.status)}
                  </span>
                  <span className="field-hint">Controlled via Start / Stop</span>
                </div>
              </div>

              <div className="field">
                {isCreator ? (
                  <>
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
                  </>
                ) : (
                  <>
                    <span className="field-label">Priority</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minHeight: "40px" }}>
                      <span
                        className={`tag ${
                          task.priority === "High"
                            ? "tag-high"
                            : task.priority === "Medium"
                              ? "tag-medium"
                              : "tag-low"
                        }`}
                      >
                        <span className="tag-dot" />
                        {task.priority}
                      </span>
                      <span className="field-hint">Set by task creator</span>
                    </div>
                  </>
                )}
              </div>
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
                disabled={!isCreator}
              />
            </div>

            <div className="field">
              <span className="field-label">
                Assignees ({assigneeIds.length} selected)
              </span>
              {canReassignTask ? (
                <div className="assignee-checklist" role="group" aria-label="Task assignees">
                  {project.members.map((m) => (
                    <label key={m.user_id} className="assignee-option">
                      <input
                        type="checkbox"
                        checked={assigneeIds.includes(m.user_id)}
                        disabled={!isCreator}
                        onChange={() =>
                          setAssigneeIds((prev) =>
                            prev.includes(m.user_id) ? prev.filter((id) => id !== m.user_id) : [...prev, m.user_id],
                          )
                        }
                      />
                      <span>{m.full_name}</span>
                      <span className="field-hint">{m.email}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="field-hint">
                  {task.assignee_name || "Unassigned"} (only task creator or project owner can reassign)
                </div>
              )}
            </div>

            {isCreator ? (
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            ) : (
              <p className="field-hint">
                Assigned members control progress via Start task / Stop task above. Only the task creator ({task.creator_name}) can change priority or specification details.
              </p>
            )}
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

      <ReassignTaskModal
        task={reassignModalOpen ? task : null}
        members={project.members}
        onClose={() => setReassignModalOpen(false)}
        onSubmit={handleReassign}
      />
    </AppShell>
  );
}
