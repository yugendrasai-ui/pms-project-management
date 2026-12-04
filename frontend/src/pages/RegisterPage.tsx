import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IconArrowLeft, IconMoon, IconShield, IconSun } from "../components/Icons";
import { LogoMark } from "../components/LogoMark";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export function RegisterPage() {
  const { register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await register(email.trim(), fullName.trim(), password);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <aside className="auth-aside">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <LogoMark />
          <button
            type="button"
            className="btn btn-sm"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
          >
            {theme === "light" ? <IconMoon /> : <IconSun />}
            <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
          </button>
        </div>

        <div style={{ maxWidth: "44ch", display: "flex", flexDirection: "column", gap: "1.1rem" }}>
          <div>
            <div className="mono" style={{ fontSize: "0.75rem", color: "var(--accent)", marginBottom: "0.55rem", fontWeight: 600 }}>
              ACCOUNT PROVISIONING
            </div>
            <h1>Create your PMS workspace account.</h1>
            <p className="field-hint" style={{ marginTop: "0.75rem", fontSize: "0.95rem" }}>
              Once registered, you can create projects, invite teammates by email, manage tasks in color-coded Kanban or paginated table views, and inspect every active PBAC rule.
            </p>
          </div>

          <div className="auth-preview-card">
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "0.82rem", fontWeight: 600 }}>
              <IconShield size={15} />
              <span>Visual Priority &amp; Completion Tracking</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
              <span className="tag tag-high">
                <span className="tag-dot" /> High
              </span>
              <span className="tag tag-medium">
                <span className="tag-dot" /> Medium
              </span>
              <span className="tag tag-low">
                <span className="tag-dot" /> Low
              </span>
              <span className="tag tag-completed">Completed</span>
            </div>
          </div>
        </div>

        <div className="field-hint">PMS Full-Stack Workspace</div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div style={{ marginBottom: "0.85rem" }}>
            <Link to="/login" className="btn btn-sm">
              <IconArrowLeft />
              <span>Back to sign in</span>
            </Link>
          </div>
          <h2 style={{ fontSize: "1.4rem" }}>Create an account</h2>
          <p className="field-hint" style={{ marginTop: "0.3rem" }}>
            All credentials are hashed with bcrypt and issued scoped JWT tokens.
          </p>

          <form
            onSubmit={handleSubmit}
            noValidate
            style={{ marginTop: "1.35rem", display: "flex", flexDirection: "column", gap: "0.95rem" }}
          >
            {error && (
              <div className="field-error" role="alert">
                {error}
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="reg-name">
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                className="input"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Rivera"
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="reg-email">
                Email address
              </label>
              <input
                id="reg-email"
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
              <label className="field-label" htmlFor="reg-password">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                className="input"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="reg-confirm">
                Confirm password
              </label>
              <input
                id="reg-confirm"
                type="password"
                className="input"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
              {submitting ? "Creating account..." : "Create free account"}
            </button>
          </form>

          <p className="field-hint" style={{ marginTop: "1.25rem", textAlign: "center" }}>
            Already registered? <Link to="/login">Sign in instead</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
