import React from "react";

export function LoadingState({ label = "Loading workspace data..." }: { label?: string }) {
  return (
    <div className="panel" role="status" aria-live="polite" style={{ padding: "2rem", textAlign: "center" }}>
      <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{label}</div>
      <p className="field-hint" style={{ marginTop: "0.35rem" }}>
        Verifying session and retrieving records.
      </p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      className="panel"
      style={{
        padding: "2.25rem 1.5rem",
        textAlign: "center",
        borderStyle: "dashed",
      }}
    >
      <h3>{title}</h3>
      <p className="field-hint" style={{ maxWidth: "46ch", margin: "0.45rem auto 0" }}>
        {description}
      </p>
      {action && <div style={{ marginTop: "1rem" }}>{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load this view",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="panel"
      role="alert"
      style={{
        borderColor: "var(--danger-text)",
        backgroundColor: "var(--danger-bg)",
      }}
    >
      <h3 style={{ color: "var(--danger-text)" }}>{title}</h3>
      <p style={{ marginTop: "0.35rem", color: "var(--text-primary)" }}>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry} style={{ marginTop: "0.85rem" }}>
          Retry request
        </button>
      )}
    </div>
  );
}
