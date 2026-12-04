import React, { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Avatar } from "./Avatar";
import {
  IconArrowLeft,
  IconDashboard,
  IconFolder,
  IconLogout,
  IconMenu,
  IconMoon,
  IconShield,
  IconSun,
} from "./Icons";
import { LogoMark } from "./LogoMark";

export function AppShell({
  title,
  subtitle,
  sectionLabel = "Overview",
  backFallback = "/dashboard",
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  sectionLabel?: string;
  backFallback?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const canHistoryBack =
    typeof window !== "undefined" &&
    typeof window.history.state?.idx === "number" &&
    window.history.state.idx > 0;

  const isAtDashboardRoot = location.pathname === "/dashboard" && !canHistoryBack;

  const handleBack = () => {
    if (isAtDashboardRoot) return;
    if (canHistoryBack) {
      navigate(-1);
    } else {
      navigate(backFallback);
    }
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {drawerOpen && (
        <div
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.4)",
            zIndex: 50,
          }}
        />
      )}

      <aside className={`sidebar ${drawerOpen ? "open" : ""}`} aria-label="Workspace sidebar">
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 0.35rem" }}>
            <LogoMark />
            <button
              type="button"
              className="btn btn-sm mobile-only"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
            >
              Close
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Primary navigation">
            <div className="sidebar-section-label">Workspace</div>
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={() => setDrawerOpen(false)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem" }}>
                <IconDashboard />
                <span>Dashboard</span>
              </span>
            </NavLink>
            <NavLink
              to="/projects"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={() => setDrawerOpen(false)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem" }}>
                <IconFolder />
                <span>Projects</span>
              </span>
            </NavLink>

            <div className="sidebar-section-label" style={{ marginTop: "1rem" }}>
              Authorization
            </div>
            <NavLink
              to="/policies"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={() => setDrawerOpen(false)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem" }}>
                <IconShield />
                <span>PBAC Policies</span>
              </span>
            </NavLink>
          </nav>
        </div>

        <div
          style={{
            borderTop: "1px solid var(--rail-border)",
            paddingTop: "1rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
        >
          {user && (
            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
              <Avatar name={user.full_name} size={34} />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: "0.875rem",
                    color: "var(--rail-text)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {user.full_name}
                </div>
                <div
                  className="field-hint"
                  style={{
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {user.email}
                </div>
              </div>
            </div>
          )}

          <button type="button" className="btn btn-sm" onClick={handleLogout} style={{ width: "100%" }}>
            <IconLogout />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
            <button
              type="button"
              className="btn btn-sm mobile-only"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
            >
              <IconMenu />
              <span>Menu</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={handleBack}
              disabled={isAtDashboardRoot}
              title={isAtDashboardRoot ? "Already at workspace home" : "Go back"}
              aria-label="Go back"
            >
              <IconArrowLeft />
              <span>Back</span>
            </button>
            <div className="breadcrumb" aria-label="Breadcrumb">
              <span>PMS</span>
              <span>/</span>
              <span className="breadcrumb-current">{sectionLabel}</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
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
        </header>

        <main id="main-content" className="page-content">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: "1rem",
              marginBottom: "1.35rem",
            }}
          >
            <div>
              <h1>{title}</h1>
              {subtitle && (
                <p className="field-hint" style={{ marginTop: "0.25rem", fontSize: "0.9rem" }}>
                  {subtitle}
                </p>
              )}
            </div>
            {actions && <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>{actions}</div>}
          </div>

          {children}
        </main>

        <footer className="app-footer">
          <span>PMS: Policy-Based Access Control Workspace</span>
          <div style={{ display: "flex", gap: "1rem" }}>
            <NavLink to="/projects">Projects</NavLink>
            <NavLink to="/policies">Active Policies</NavLink>
          </div>
        </footer>
      </div>
    </div>
  );
}
