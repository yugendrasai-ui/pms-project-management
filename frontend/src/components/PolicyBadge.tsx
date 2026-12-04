import type { PolicyDecision } from "../api/types";

export function PolicyBadge({ decision }: { decision?: PolicyDecision }) {
  if (!decision) return null;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.45rem",
        padding: "0.28rem 0.55rem",
        borderRadius: "4px",
        border: "1px solid var(--border-hairline)",
        backgroundColor: decision.allowed ? "var(--core-sage-soft)" : "var(--bg-rail)",
        color: decision.allowed ? "var(--core-sage)" : "var(--text-secondary)",
        fontSize: "0.75rem",
      }}
      title={decision.reason}
    >
      <span className="mono" style={{ fontWeight: 500 }}>
        {decision.rule_id}
      </span>
      <span>{decision.allowed ? "Allowed" : "Restricted"}</span>
    </div>
  );
}
