import { useEffect } from "react";
import type { Task } from "../api/types";

interface StopTaskModalProps {
  task: Task | null;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (task: Task) => Promise<void>;
}

export function StopTaskModal({ task, busy = false, onClose, onConfirm }: StopTaskModalProps) {
  useEffect(() => {
    if (!task) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [task, busy, onClose]);

  if (!task) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="stop-task-title" style={{ maxWidth: "440px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
          <h2 id="stop-task-title">Stop task work?</h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            disabled={busy}
            aria-label="Close stop task confirmation"
          >
            Close
          </button>
        </div>

        <p style={{ fontSize: "0.9375rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
          Do you want to stop <span className="mono">{task.task_key}</span> ({task.title}) and mark this task as{" "}
          <strong style={{ color: "var(--text-primary)" }}>Completed</strong>?
        </p>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", marginTop: "1.35rem" }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void onConfirm(task)}
          >
            {busy ? "Completing..." : "Yes, mark Completed"}
          </button>
        </div>
      </div>
    </div>
  );
}
