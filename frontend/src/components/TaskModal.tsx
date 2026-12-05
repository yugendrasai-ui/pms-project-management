import React, { useEffect, useState } from "react";
import type { Member, Task, TaskPriority, TaskStatus } from "../api/types";

interface TaskModalProps {
  open: boolean;
  mode: "create" | "edit";
  members: Member[];
  initial?: Task | null;
  onClose: () => void;
  onSubmit: (values: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    due_date: string | null;
    assignee_ids: string[];
  }) => Promise<void>;
}

export function TaskModal({ open, mode, members, initial, onClose, onSubmit }: TaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("Todo");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [dueDate, setDueDate] = useState("");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(initial?.title || "");
      setDescription(initial?.description || "");
      setStatus(initial?.status || "Todo");
      setPriority(initial?.priority || "Medium");
      setDueDate(initial?.due_date || "");
      const initialIds =
        initial?.assignee_ids && initial.assignee_ids.length > 0
          ? initial.assignee_ids
          : initial?.assignee_id
            ? [initial.assignee_id]
            : [];
      setAssigneeIds(initialIds);
      setError(null);
    }
  }, [open, initial]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleAssignee = (userId: string) => {
    setAssigneeIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setError("Task title must be at least 2 characters.");
      return;
    }
    if (status === "Completed" && (assigneeIds.length === 0 || !dueDate || !description.trim())) {
      setError(
        "Marking a task Completed requires at least one assignee, a due date, and a description.",
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        due_date: dueDate || null,
        assignee_ids: assigneeIds,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save task.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="panel-header">
          <h2 id="task-modal-title">{mode === "create" ? "Create task" : `Edit ${initial?.task_key}`}</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancel
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
          {error && (
            <div className="field-error" role="alert">
              {error}
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="task-title">
              Title
            </label>
            <input
              id="task-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Implement PBAC policy middleware"
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-desc">
              Description
            </label>
            <textarea
              id="task-desc"
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Acceptance criteria and verification notes."
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div className="field">
              <label className="field-label" htmlFor="task-status">
                Status
              </label>
              <select
                id="task-status"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="Todo">Yet to Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="task-priority">
                Priority
              </label>
              <select
                id="task-priority"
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

          <div className="field">
            <label className="field-label" htmlFor="task-due">
              Due date
            </label>
            <input
              id="task-due"
              type="date"
              className="input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">
              Assignees ({assigneeIds.length} selected)
            </span>
            <div className="assignee-checklist" role="group" aria-label="Task assignees">
              {members.map((m) => (
                <label key={m.user_id} className="assignee-option">
                  <input
                    type="checkbox"
                    checked={assigneeIds.includes(m.user_id)}
                    onChange={() => toggleAssignee(m.user_id)}
                  />
                  <span>{m.full_name}</span>
                  <span className="field-hint">{m.email}</span>
                </label>
              ))}
            </div>
          </div>

          <p className="field-hint">
            Completion rule: Marking a task Completed requires an assignee, due date, and description.
          </p>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", marginTop: "0.35rem" }}>
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : mode === "create" ? "Create task" : "Save task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
