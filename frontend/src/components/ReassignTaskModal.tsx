import React, { useEffect, useState } from "react";
import type { Member, Task } from "../api/types";

interface ReassignTaskModalProps {
  task: Task | null;
  members: Member[];
  onClose: () => void;
  onSubmit: (task: Task, values: { assignee_ids: string[]; remarks: string; reset_to_todo: boolean }) => Promise<void>;
}

export function ReassignTaskModal({ task, members, onClose, onSubmit }: ReassignTaskModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [remarks, setRemarks] = useState("");
  const [resetToTodo, setResetToTodo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (task) {
      const initialIds =
        task.assignee_ids && task.assignee_ids.length > 0
          ? task.assignee_ids
          : task.assignee_id
            ? [task.assignee_id]
            : [];
      setSelectedIds(initialIds);
      setRemarks("");
      setResetToTodo(task.status === "Completed");
      setError(null);
    }
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [task, submitting, onClose]);

  if (!task) return null;

  const toggleMember = (userId: string) => {
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setError("Select at least one team member to reassign this task.");
      return;
    }
    if (remarks.trim().length < 2) {
      setError("Please add remarks explaining the reassignment.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(task, {
        assignee_ids: selectedIds,
        remarks: remarks.trim(),
        reset_to_todo: resetToTodo,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reassign task.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="reassign-modal-title">
        <div className="panel-header">
          <h2 id="reassign-modal-title">Reassign {task.task_key}</h2>
          <button type="button" className="btn btn-sm" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
          {error && (
            <div className="field-error" role="alert">
              {error}
            </div>
          )}

          <p className="field-hint">
            Assign one or more team members to <strong style={{ color: "var(--text-primary)" }}>{task.title}</strong> and
            provide remarks for the handoff.
          </p>

          <div className="field">
            <span className="field-label">Assign to ({selectedIds.length} selected)</span>
            <div className="assignee-checklist" role="group" aria-label="Reassign team members">
              {members.map((m) => (
                <label key={m.user_id} className="assignee-option">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(m.user_id)}
                    onChange={() => toggleMember(m.user_id)}
                  />
                  <span>{m.full_name}</span>
                  <span className="field-hint">{m.email}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="reassign-remarks">
              Remarks
            </label>
            <textarea
              id="reassign-remarks"
              className="textarea"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Explain why the task is being reassigned or what needs follow-up..."
              required
            />
          </div>

          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem" }}>
            <input
              type="checkbox"
              checked={resetToTodo}
              onChange={(e) => setResetToTodo(e.target.checked)}
            />
            <span>Reset status to Yet to Do</span>
          </label>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", marginTop: "0.35rem" }}>
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Reassigning..." : "Reassign task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
