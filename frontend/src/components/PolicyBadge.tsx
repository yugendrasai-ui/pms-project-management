import type { PolicyDecision } from "../api/types";
import { IconCheck, IconLock } from "./Icons";

export function PolicyBadge({ decision }: { decision?: PolicyDecision }) {
  if (!decision) return null;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.4rem",
        padding: "0.3rem 0.6rem",
        borderRadius: "6px",
        border: "1px solid var(--border-hairline)",
        backgroundColor: decision.allowed ? "var(--status-done-bg)" : "var(--bg-subtle)",
        color: decision.allowed ? "var(--status-done-text)" : "var(--text-secondary)",
        fontSize: "0.75rem",
      }}
      title={decision.reason}
    >
      {decision.allowed ? <IconCheck size={13} /> : <IconLock size={13} />}
      <span className="mono" style={{ fontWeight: 600 }}>
        {decision.rule_id}
      </span>
      <span>{decision.allowed ? "Allowed" : "Restricted"}</span>
    </div>
  );
}
