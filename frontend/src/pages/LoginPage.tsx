import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IconMoon, IconShield, IconSun } from "../components/Icons";
import { LogoMark } from "../components/LogoMark";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter both your email address and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <aside className="auth-aside">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <LogoMark onDark />
          <button
            type="button"
            className="btn btn-sm btn-rail"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
          >
            {theme === "light" ? <IconMoon /> : <IconSun />}
            <span>{theme === "light" ? "Dark slate" : "Light paper"}</span>
          </button>
        </div>

        <div style={{ maxWidth: "46ch", display: "flex", flexDirection: "column", gap: "1.15rem" }}>
          <div>
            <div className="mono" style={{ fontSize: "0.75rem", color: "#93C5FD", marginBottom: "0.6rem" }}>
              PROJECT &amp; TASK WORKSPACE
            </div>
            <h1>Structured project delivery governed by explicit policy.</h1>
            <p className="field-hint" style={{ marginTop: "0.75rem", fontSize: "0.95rem" }}>
              Docket separates authorization from business logic using centralized Policy-Based Access Control (PBAC) rules evaluated against project membership, task ownership, and completion criteria.
            </p>
          </div>

          <div className="auth-preview-card">
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "0.8rem", fontWeight: 600, color: "#E2E8F0" }}>
              <IconShield size={15} />
              <span>Task Priority &amp; Status System</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
              <span className="tag tag-high">
                <span className="tag-dot" /> High Priority
              </span>
              <span className="tag tag-medium">
                <span className="tag-dot" /> Medium Priority
              </span>
              <span className="tag tag-low">
                <span className="tag-dot" /> Low Priority
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
              <span className="tag tag-todo">Todo</span>
              <span className="tag tag-progress">In Progress</span>
              <span className="tag tag-completed">Completed</span>
            </div>
          </div>

          <dl
            style={{
              margin: 0,
              display: "grid",
              gap: "0.65rem",
              borderTop: "1px solid var(--rail-border)",
              paddingTop: "1rem",
            }}
          >
            <div>
              <dt style={{ fontWeight: 600, fontSize: "0.875rem", color: "#FFFFFF" }}>
                <span className="mono">authorize(user, action, resource)</span>
              </dt>
              <dd className="field-hint" style={{ margin: "0.15rem 0 0" }}>
                Loaded from declarative YAML policy definitions with zero static roles.
              </dd>
            </div>
            <div>
              <dt style={{ fontWeight: 600, fontSize: "0.875rem", color: "#FFFFFF" }}>
                JWT + Rotating Refresh Tokens
              </dt>
              <dd className="field-hint" style={{ margin: "0.15rem 0 0" }}>
                Immediate token revocation on sign out and automatic session renewal.
              </dd>
            </div>
          </dl>
        </div>

        <div className="field-hint">Docket Full-Stack Workspace</div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h2 style={{ fontSize: "1.4rem" }}>Sign in to Docket</h2>
          <p className="field-hint" style={{ marginTop: "0.3rem" }}>
            Access your projects, task boards, and active PBAC policies.
          </p>

          <form
            onSubmit={handleSubmit}
            noValidate
            style={{ marginTop: "1.35rem", display: "flex", flexDirection: "column", gap: "1rem" }}
          >
            {error && (
              <div className="field-error" role="alert">
                {error}
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="login-email">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                className="input"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                className="input"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
              {submitting ? "Signing in..." : "Sign in to workspace"}
            </button>
          </form>

          <p className="field-hint" style={{ marginTop: "1.25rem", textAlign: "center" }}>
            New to Docket? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
