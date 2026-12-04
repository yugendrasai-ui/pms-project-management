import { useCallback, useEffect, useState } from "react";
import { fetchPolicies } from "../api/dashboard";
import type { PolicySet } from "../api/types";
import { AppShell } from "../components/AppShell";
import { ErrorState, LoadingState } from "../components/StateViews";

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
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="panel" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.75rem" }}>
            <div>
              <div className="mono" style={{ fontSize: "0.8rem", color: "var(--core-navy)" }}>
                MODEL: {policySet.model.toUpperCase()} (v{policySet.version})
              </div>
              <p className="field-hint" style={{ marginTop: "0.3rem" }}>
                {policySet.description}
              </p>
            </div>
            <span className="tag tag-completed tabular">{policySet.policies.length} active rules</span>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rule ID</th>
                  <th>Action</th>
                  <th>Resource</th>
                  <th>Policy Description</th>
                  <th>Condition AST (YAML)</th>
                </tr>
              </thead>
              <tbody>
                {policySet.policies.map((rule) => (
                  <tr key={rule.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {rule.id}
                    </td>
                    <td className="mono">{rule.action}</td>
                    <td>{rule.resource_type}</td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{rule.description}</div>
                      <div className="field-hint" style={{ marginTop: "0.15rem" }}>
                        Deny: {rule.deny_reason}
                      </div>
                    </td>
                    <td>
                      <pre
                        className="mono"
                        style={{
                          margin: 0,
                          fontSize: "0.75rem",
                          background: "var(--bg-rail)",
                          padding: "0.45rem 0.6rem",
                          borderRadius: "4px",
                          overflowX: "auto",
                        }}
                      >
                        {JSON.stringify(rule.condition, null, 2)}
                      </pre>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
