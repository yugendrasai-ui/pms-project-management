import { useCallback, useEffect, useState } from "react";
import { fetchPolicies } from "../api/dashboard";
import type { PolicySet } from "../api/types";
import { AppShell } from "../components/AppShell";
import { IconCheck, IconShield } from "../components/Icons";
import { ErrorState, LoadingState } from "../components/StateViews";

function formatYamlScalar(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  const str = String(value);
  if (/[:#{}[\],&*!|>'"%@`\n]/.test(str) || str.trim() !== str || str === "") {
    return JSON.stringify(str);
  }
  return str;
}

function toYaml(value: unknown, indent = 0): string {
  const pad = "  ".repeat(indent);
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item !== null && typeof item === "object") {
          const inner = toYaml(item, indent + 1);
          const lines = inner.split("\n");
          return `${pad}- ${lines[0].trimStart()}${lines.length > 1 ? "\n" + lines.slice(1).join("\n") : ""}`;
        }
        return `${pad}- ${formatYamlScalar(item)}`;
      })
      .join("\n");
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, val]) => {
        if (val !== null && typeof val === "object") {
          return `${pad}${key}:\n${toYaml(val, indent + 1)}`;
        }
        return `${pad}${key}: ${formatYamlScalar(val)}`;
      })
      .join("\n");
  }
  return `${pad}${formatYamlScalar(value)}`;
}

export function PoliciesPage() {
  const [policySet, setPolicySet] = useState<PolicySet | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPolicies();
      setPolicySet(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load PBAC policy configuration.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AppShell
      title="PBAC Policy Engine"
      subtitle="Live rules loaded from backend/config/policies.yaml and evaluated centrally via authorize(user, action, resource)."
      sectionLabel="PBAC Policies"
    >
      {loading && <LoadingState label="Loading YAML policy definitions..." />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && policySet && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
          <div
            className="panel"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
            }}
          >
            <div style={{ minWidth: 0, flex: "1 1 320px" }}>
              <div
                className="mono"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  fontSize: "0.8rem",
                  color: "var(--core-navy)",
                  fontWeight: 600,
                }}
              >
                <IconShield size={15} />
                <span>
                  MODEL: {policySet.model.toUpperCase()} (v{policySet.version})
                </span>
              </div>
              <p className="field-hint" style={{ marginTop: "0.35rem" }}>
                {policySet.description}
              </p>
            </div>
            <span className="tag tag-completed tabular">
              <IconCheck size={13} />
              {policySet.policies.length} active YAML rules
            </span>
          </div>

          <div className="policies-grid">
            {policySet.policies.map((rule) => (
              <article
                key={rule.id}
                className="panel-bordered"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "0.85rem",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.45rem",
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem" }}>
                      <span className="mono tag tag-low">{rule.id}</span>
                      <span className="mono tag">{rule.action}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                      <span className="tag">{rule.resource_type}</span>
                      <span className="tag tag-completed">{rule.effect.toUpperCase()}</span>
                    </div>
                  </div>

                  <div style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text-primary)" }}>
                    {rule.description}
                  </div>
                  <div className="field-hint">Deny: {rule.deny_reason}</div>
                </div>

                <div>
                  <div
                    className="mono"
                    style={{
                      fontSize: "0.72rem",
                      color: "var(--text-tertiary)",
                      marginBottom: "0.35rem",
                      fontWeight: 500,
                    }}
                  >
                    YAML Condition
                  </div>
                  <pre className="mono policy-yaml-block">{toYaml(rule.condition)}</pre>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
