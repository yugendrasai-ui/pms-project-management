import React, { useEffect, useState } from "react";
import type { Project, ProjectStatus } from "../api/types";

interface ProjectModalProps {
  open: boolean;
  mode: "create" | "edit";
  initial?: Project | null;
  onClose: () => void;
  onSubmit: (values: { key: string; name: string; description: string; status: ProjectStatus }) => Promise<void>;
}

export function ProjectModal({ open, mode, initial, onClose, onSubmit }: ProjectModalProps) {
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("Active");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setKey(initial?.key || "");
      setName(initial?.name || "");
      setDescription(initial?.description || "");
      setStatus(initial?.status || "Active");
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedKey = key.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (mode === "create" && (cleanedKey.length < 2 || cleanedKey.length > 10)) {
      setError("Project key must be 2 to 10 letters or numbers (e.g. DOC).");
      return;
    }
    if (name.trim().length < 2) {
      setError("Project name must be at least 2 characters.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        key: cleanedKey,
        name: name.trim(),
        description: description.trim(),
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save project.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="panel-header">
          <h2 id="project-modal-title">{mode === "create" ? "Create new project" : "Edit project settings"}</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancel
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {error && (
            <div className="field-error" role="alert">
              {error}
            </div>
          )}

          {mode === "create" && (
            <div className="field">
              <label className="field-label" htmlFor="project-key">
                Project key
              </label>
              <input
                id="project-key"
                className="input mono"
                value={key}
                onChange={(e) => setKey(e.target.value.toUpperCase())}
                placeholder="ENG"
                maxLength={10}
                required
              />
              <span className="field-hint">Used as prefix for task keys (e.g. ENG-1).</span>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="project-name">
              Project name
            </label>
            <input
              id="project-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Core Platform Architecture"
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-desc">
              Description
            </label>
            <textarea
              id="project-desc"
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope, milestones, and technical ownership."
            />
          </div>

          {mode === "edit" && (
            <div className="field">
              <label className="field-label" htmlFor="project-status">
                Project status
              </label>
              <select
                id="project-status"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              >
                <option value="Active">Active</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", marginTop: "0.5rem" }}>
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : mode === "create" ? "Create project" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
