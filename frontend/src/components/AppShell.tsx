import React, { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../api/notifications";
import type { AppNotification } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { Avatar } from "./Avatar";
import {
  IconArrowLeft,
  IconBell,
  IconDashboard,
  IconFolder,
  IconLogout,
  IconMenu,
  IconMoon,
  IconShield,
  IconSun,
} from "./Icons";
import { LogoMark } from "./LogoMark";

function isHighPriorityNotification(item: AppNotification): boolean {
  return item.priority === "High" || item.title.startsWith("High Priority");
}

function formatShortTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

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
  const { user, logout, deleteAccount } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifWrapperRef = useRef<HTMLDivElement | null>(null);
  const accountWrapperRef = useRef<HTMLDivElement | null>(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const feed = await listNotifications();
      setNotifications(feed.items);
      setUnreadCount(feed.unread_count);

      const storageKey = `pms_announced_notifs_${user.id}`;
      let announced: string[] = [];
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        announced = raw ? (JSON.parse(raw) as string[]) : [];
      } catch {
        announced = [];
      }
      const announcedSet = new Set(announced);
      const freshUnread = feed.items.filter((item) => !item.is_read && !announcedSet.has(item.id));
      if (freshUnread.length > 0) {
        freshUnread.slice(0, 2).forEach((item) => {
          pushToast({
            kind: isHighPriorityNotification(item) ? "urgent" : "info",
            title: item.title,
            detail: item.message,
          });
        });
        freshUnread.forEach((item) => announcedSet.add(item.id));
        try {
          window.sessionStorage.setItem(storageKey, JSON.stringify(Array.from(announcedSet).slice(-50)));
        } catch {
          // Ignore sessionStorage write errors in restricted browsing contexts.
        }
      }
    } catch {
      // Ignore transient polling failures so workspace usage is uninterrupted.
    }
  }, [pushToast, user]);

  useEffect(() => {
    void fetchNotifications();
    const timer = window.setInterval(() => {
      void fetchNotifications();
    }, 8000);
    const onFocus = () => {
      void fetchNotifications();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        setNotifOpen(false);
        setAccountOpen(false);
        if (!deletingAccount) setConfirmDeleteOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (notifWrapperRef.current && !notifWrapperRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (accountWrapperRef.current && !accountWrapperRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [deletingAccount]);

  const handleOpenNotification = async (item: AppNotification) => {
    setNotifOpen(false);
    if (!item.is_read) {
      try {
        await markNotificationRead(item.id);
        setNotifications((prev) =>
          prev.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Ignore read update failures during navigation.
      }
    }
    if (item.task_id) {
      navigate(`/tasks/${item.task_id}`);
    } else if (item.project_id) {
      navigate(`/projects/${item.project_id}`);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((row) => ({ ...row, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Could not mark notifications read",
        detail: err instanceof Error ? err.message : "Request failed",
      });
    }
  };

  const handleLogout = async () => {
    setAccountOpen(false);
    await logout();
    navigate("/login");
  };

  const handleConfirmDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteAccount();
      setConfirmDeleteOpen(false);
      pushToast({ kind: "info", title: "Account deleted", detail: "Signed out cleanly." });
      navigate("/login");
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Could not delete account",
        detail: err instanceof Error ? err.message : "Request failed",
      });
    } finally {
      setDeletingAccount(false);
    }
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
          <div className="topbar-controls">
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
          </div>

          <div className="breadcrumb" aria-label="Breadcrumb">
            <span>PMS</span>
            <span>/</span>
            <span className="breadcrumb-current">{sectionLabel}</span>
          </div>

          <div className="topbar-actions">
            <div className="notif-wrapper" ref={notifWrapperRef}>
              {(() => {
                const hasUrgentUnread = notifications.some(
                  (item) => !item.is_read && isHighPriorityNotification(item),
                );
                return (
                  <button
                    type="button"
                    className={`btn btn-sm notif-trigger ${hasUrgentUnread ? "notif-trigger-urgent" : ""}`}
                    onClick={() => {
                      const next = !notifOpen;
                      setNotifOpen(next);
                      setAccountOpen(false);
                      if (next) void fetchNotifications();
                    }}
                    aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
                    aria-expanded={notifOpen}
                    title="Notifications"
                  >
                    <IconBell size={15} />
                    {unreadCount > 0 && (
                      <span className={`notif-badge ${hasUrgentUnread ? "notif-badge-urgent" : ""}`}>
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </button>
                );
              })()}

              {notifOpen && (
                <div className="notif-popover" role="dialog" aria-label="Notifications">
                  <div className="notif-popover-header">
                    <span style={{ fontWeight: 700, fontSize: "0.875rem" }}>
                      Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
                    </span>
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() => void handleMarkAllRead()}
                      disabled={unreadCount === 0}
                    >
                      Mark all read
                    </button>
                  </div>

                  {notifications.length === 0 ? (
                    <div style={{ padding: "1rem 0.9rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                      No notifications yet. Assignment alerts appear here when a teammate assigns a task to you.
                    </div>
                  ) : (
                    <div className="notif-list">
                      {notifications.map((item) => {
                        const urgent = isHighPriorityNotification(item);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`notif-item ${item.is_read ? "" : "unread"} ${urgent ? "high-priority" : ""}`}
                            onClick={() => void handleOpenNotification(item)}
                          >
                            {!item.is_read && (
                              <span className={`notif-dot ${urgent ? "urgent" : ""}`} aria-hidden="true" />
                            )}
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                                <span style={{ fontWeight: item.is_read ? 600 : 700, fontSize: "0.82rem" }}>
                                  {item.title}
                                </span>
                                {urgent && (
                                  <span className="tag tag-high" style={{ fontSize: "0.65rem", padding: "0.08rem 0.42rem" }}>
                                    High Priority
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
                                {item.message}
                              </div>
                              <div style={{ fontSize: "0.72rem", color: "var(--text-tertiary)", marginTop: "0.25rem" }}>
                                {formatShortTime(item.created_at)}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn btn-sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            >
              {theme === "light" ? <IconMoon /> : <IconSun />}
              <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
            </button>

            {user && (
              <div className="account-wrapper" ref={accountWrapperRef}>
                <button
                  type="button"
                  className="btn btn-sm account-trigger"
                  onClick={() => {
                    setAccountOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  aria-label="Account menu"
                  aria-expanded={accountOpen}
                  title={`Signed in as ${user.email}`}
                >
                  <Avatar name={user.full_name} size={22} />
                  <span className="account-name">{user.full_name}</span>
                </button>

                {accountOpen && (
                  <div className="account-popover" role="dialog" aria-label="Account options">
                    <div style={{ padding: "0.75rem 0.9rem", borderBottom: "1px solid var(--border-hairline)" }}>
                      <div style={{ fontWeight: 700, fontSize: "0.875rem" }}>{user.full_name}</div>
                      <div className="field-hint" style={{ wordBreak: "break-all" }}>
                        {user.email}
                      </div>
                    </div>
                    <div style={{ padding: "0.65rem 0.75rem", display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                      <button type="button" className="btn btn-sm" onClick={handleLogout} style={{ width: "100%" }}>
                        <IconLogout />
                        <span>Sign out</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => {
                          setAccountOpen(false);
                          setConfirmDeleteOpen(true);
                        }}
                        style={{ width: "100%" }}
                      >
                        Delete my account
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {confirmDeleteOpen && user && (
          <div
            className="modal-backdrop"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget && !deletingAccount) setConfirmDeleteOpen(false);
            }}
          >
            <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="delete-account-title" style={{ maxWidth: "430px" }}>
              <div className="panel-header">
                <h2 id="delete-account-title">Delete account?</h2>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={deletingAccount}
                  onClick={() => setConfirmDeleteOpen(false)}
                >
                  Close
                </button>
              </div>
              <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
                Permanently delete <strong style={{ color: "var(--text-primary)" }}>{user.email}</strong> and any projects
                created under this account? This cannot be undone.
              </p>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", marginTop: "1.25rem" }}>
                <button
                  type="button"
                  className="btn"
                  disabled={deletingAccount}
                  onClick={() => setConfirmDeleteOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={deletingAccount}
                  onClick={() => void handleConfirmDeleteAccount()}
                >
                  {deletingAccount ? "Deleting..." : "Yes, delete account"}
                </button>
              </div>
            </div>
          </div>
        )}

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
