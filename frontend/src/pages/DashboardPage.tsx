import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchDashboard } from "../api/dashboard";
import { createProject } from "../api/projects";
import type { DashboardSummary, ProjectStatus } from "../api/types";
import { AppShell } from "../components/AppShell";
import {
  IconActivity,
  IconCheckCircle,
  IconChecklist,
  IconClock,
  IconFolder,
  IconPlus,
} from "../components/Icons";
import { ProjectModal } from "../components/ProjectModal";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { useToast } from "../context/ToastContext";

function statusClass(status: string): string {
  if (status === "Completed") return "tag tag-completed";
  if (status === "In Progress") return "tag tag-progress";
  return "tag tag-todo";
}

function priorityClass(priority: string): string {
  if (priority === "High") return "tag tag-high";
  if (priority === "Medium") return "tag tag-medium";
  return "tag tag-low";
}

export function DashboardPage() {
  const { pushToast } = useToast();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await fetchDashboard();
      setData(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateProject = async (values: {
    key: string;
    name: string;
    description: string;
    status: ProjectStatus;
  }) => {
    const created = await createProject({
      key: values.key,
      name: values.name,
      description: values.description,
    });
    pushToast({ kind: "success", title: `Created project ${created.key}`, detail: created.name });
    await load();
  };

  return (
    <AppShell
      title="Workspace Dashboard"
      subtitle="Live project counts, pending tasks, and recent activity across your memberships."
      actions={
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <IconPlus />
          <span>New project</span>
        </button>
      }
    >
      {loading && <LoadingState label="Loading dashboard metrics..." />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && data && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <section aria-label="Workspace statistics" className="kpi-strip">
            <div className="kpi-cell">
              <div className="kpi-head">
                <span className="kpi-label">Total Projects</span>
                <span className="kpi-icon">
                  <IconFolder />
                </span>
              </div>
              <span className="kpi-value tabular">{data.total_projects}</span>
            </div>
            <div className="kpi-cell kpi-blue">
              <div className="kpi-head">
                <span className="kpi-label">Active Projects</span>
                <span className="kpi-icon">
                  <IconActivity />
                </span>
              </div>
              <span className="kpi-value tabular" style={{ color: "var(--prio-low-text)" }}>
                {data.active_projects}
              </span>
            </div>
            <div className="kpi-cell kpi-amber">
              <div className="kpi-head">
                <span className="kpi-label">Total Tasks</span>
                <span className="kpi-icon">
                  <IconChecklist />
                </span>
              </div>
              <span className="kpi-value tabular" style={{ color: "var(--prio-med-text)" }}>
                {data.total_tasks}
              </span>
            </div>
            <div className="kpi-cell kpi-green">
              <div className="kpi-head">
                <span className="kpi-label">Completed Tasks</span>
                <span className="kpi-icon">
                  <IconCheckCircle />
                </span>
              </div>
              <span className="kpi-value tabular" style={{ color: "var(--status-done-text)" }}>
                {data.completed_tasks}
              </span>
            </div>
            <div className="kpi-cell kpi-red">
              <div className="kpi-head">
                <span className="kpi-label">Pending Tasks</span>
                <span className="kpi-icon">
                  <IconClock />
                </span>
              </div>
              <span className="kpi-value tabular" style={{ color: "var(--prio-high-text)" }}>
                {data.pending_tasks}
              </span>
            </div>
          </section>

          {data.total_tasks > 0 && (
            <section className="panel" aria-label="Overall task completion progress">
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.45rem" }}>
                <span style={{ fontWeight: 600, fontSize: "0.875rem" }}>Workspace Completion Rate</span>
                <span className="mono tabular" style={{ fontSize: "0.8125rem", color: "var(--status-done-text)" }}>
                  {Math.round((data.completed_tasks / data.total_tasks) * 100)}% ({data.completed_tasks}/{data.total_tasks})
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill-done"
                  style={{ width: `${Math.round((data.completed_tasks / data.total_tasks) * 100)}%` }}
                />
              </div>
            </section>
          )}

          <div className="dashboard-grid">
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <section className="panel" aria-label="Recent projects">
                <div className="panel-header">
                  <h2>Your Projects</h2>
                  <Link to="/projects" className="btn btn-sm">
                    View all projects
                  </Link>
                </div>

                {data.recent_projects.length === 0 ? (
                  <EmptyState
                    title="No projects yet"
                    description="Create your first project to organize tasks and collaborate with team members."
                    action={
                      <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                        Create project
                      </button>
                    }
                  />
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                    {data.recent_projects.map((project) => (
                      <Link
                        key={project.id}
                        to={`/projects/${project.id}`}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "1rem",
                          padding: "0.75rem 0.85rem",
                          border: "1px solid var(--border-hairline)",
                          borderRadius: "var(--radius-sm)",
                          textDecoration: "none",
                          color: "inherit",
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            <span className="mono tag">{project.key}</span>
                            <span style={{ fontWeight: 600 }}>{project.name}</span>
                          </div>
                          <div className="field-hint" style={{ marginTop: "0.2rem" }}>
                            {project.members.length} members, {project.completed_task_count}/{project.task_count} tasks done
                          </div>
                        </div>
                        <span className="tag">{project.status}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="panel" aria-label="Pending tasks">
                <div className="panel-header">
                  <h2>Open Task Queue</h2>
                  <span className="field-hint tabular">{data.pending_tasks} pending</span>
                </div>

                {data.upcoming_tasks.length === 0 ? (
                  <EmptyState
                    title="No pending tasks"
                    description="All tasks across your accessible projects are complete or none have been created yet."
                  />
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                    {data.upcoming_tasks.map((task) => (
                      <Link
                        key={task.id}
                        to={`/tasks/${task.id}`}
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.6rem",
                          padding: "0.65rem 0.8rem",
                          border: "1px solid var(--border-hairline)",
                          borderRadius: "var(--radius-sm)",
                          textDecoration: "none",
                          color: "inherit",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", minWidth: 0 }}>
                          <span className="mono" style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                            {task.task_key}
                          </span>
                          <span style={{ fontWeight: 500 }}>{task.title}</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                          <span className={priorityClass(task.priority)}>
                            <span className="tag-dot" />
                            {task.priority}
                          </span>
                          <span className={statusClass(task.status)}>{task.status}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className="panel" aria-label="Activity timeline">
              <div className="panel-header">
                <h2>Activity Timeline</h2>
                <span className="field-hint">Audit log</span>
              </div>

              {data.recent_activity.length === 0 ? (
                <EmptyState
                  title="No activity recorded yet"
                  description="Actions across your projects and tasks will appear here chronologically."
                />
              ) : (
                <ol
                  style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.85rem",
                  }}
                >
                  {data.recent_activity.map((entry) => (
                    <li
                      key={entry.id}
                      style={{
                        borderLeft: "2px solid var(--border-strong)",
                        paddingLeft: "0.85rem",
                      }}
                    >
                      <div style={{ fontSize: "0.875rem", fontWeight: 500 }}>{entry.summary}</div>
                      <div className="field-hint" style={{ marginTop: "0.15rem" }}>
                        {entry.actor_name} (<span className="mono">{entry.action}</span>) on{" "}
                        <span className="tabular">{new Date(entry.created_at).toLocaleString()}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        mode="create"
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateProject}
      />
    </AppShell>
  );
}
